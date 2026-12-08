import Phaser from 'phaser';
import { environmentTexture } from '@/config/theme';
import { DEPTH, GAME } from '@/config/game';
import { createEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { levelHeight, levelWidth, kindForChar } from '@/data/legend';
import { Enemy } from '@/entities/Enemy';
import { Spring } from '@/entities/Spring';
import { Spikes } from '@/entities/Spikes';
import { tileCenter } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';
import type { Goal } from '@/entities/Goal';
import type { LevelDef, TileKind } from '@/types';

/**
 * Turns a level definition into a playable world.
 *
 * Responsibilities:
 *  - draw tiles
 *  - build *merged* static bodies for solid and one-way runs
 *  - place objects through the entity registry
 *  - answer `isSolidAt()` for enemies and other systems
 *
 * It knows nothing about the player, HUD, or scoring.
 */
export class LevelManager {
  readonly tileSize: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly widthPx: number;
  readonly heightPx: number;

  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneways: Phaser.Physics.Arcade.StaticGroup;

  goal?: Goal;

  private solidGrid = new Set<string>();
  private spawned: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: GameScene,
    private def: LevelDef,
  ) {
    this.tileSize = def.tileSize ?? GAME.TILE_SIZE;
    this.widthTiles = levelWidth(def);
    this.heightTiles = levelHeight(def);
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;

    this.solids = scene.physics.add.staticGroup();
    this.oneways = scene.physics.add.staticGroup();
  }

  build(): void {
    this.buildTiles();
    this.buildBodies();
    this.spawnObjects();

    this.scene.physics.world.setBounds(0, 0, this.widthPx, this.heightPx);
  }

  /** Tile coordinates -> centre of that tile, in pixels. */
  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return { x: tileCenter(tx, this.tileSize), y: tileCenter(ty, this.tileSize) };
  }

  addOneWay(platform: Phaser.GameObjects.Rectangle): Phaser.Physics.Arcade.StaticBody {
    this.oneways.add(platform);
    const body = platform.body as Phaser.Physics.Arcade.StaticBody;
    // Jump up through the platform and land on its top face.
    body.checkCollision.down = false;
    body.checkCollision.left = false;
    body.checkCollision.right = false;
    return body;
  }

  /** Is the tile under this world position solid? Used for ledge detection. */
  isSolidAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    return this.solidGrid.has(`${col},${row}`);
  }

  isGlossyAt(px: number, py: number): boolean {
    return this.kindAt(Math.floor(px / this.tileSize), Math.floor(py / this.tileSize)) === 'glossy';
  }

  private kindAt(x: number, y: number): TileKind | null {
    const row = this.def.map[y];
    if (!row) return null;
    const char = row[x] ?? '.';
    return kindForChar(this.def, char);
  }

  private buildTiles(): void {
    const environment = this.def.environment;
    for (let y = 0; y < this.heightTiles; y++) {
      for (let x = 0; x < this.widthTiles; x++) {
        const kind = this.kindAt(x, y);
        if (!kind) continue;

        const px = tileCenter(x, this.tileSize);
        const py = tileCenter(y, this.tileSize);

        switch (kind) {
          case 'solid':
          case 'glossy': {
            this.solidGrid.add(`${x},${y}`);
            const exposedTop = !['solid', 'glossy'].includes(this.kindAt(x, y - 1) ?? '');
            this.scene.add
              .image(
                px,
                py,
                kind === 'glossy' && exposedTop
                  ? TEX.glossyIce
                  : environment
                    ? environmentTexture(environment, exposedTop ? 'top' : 'base')
                    : exposedTop
                      ? TEX.tileGrass
                      : TEX.tileDirt,
              )
              .setDepth(DEPTH.tiles);
            break;
          }
          case 'oneway':
            this.scene.add
              .image(
                px,
                py,
                environment ? environmentTexture(environment, 'oneway') : TEX.tileOneway,
              )
              .setDepth(DEPTH.oneway);
            break;
          case 'spike':
            this.spawned.push(new Spikes(this.scene, px, py));
            break;
          case 'spring':
            this.spawned.push(new Spring(this.scene, px, py));
            break;
        }
      }
    }
  }

  /**
   * One body per block of tiles, not one per tile.
   *
   * Solids are merged column-first: stacked row bodies leave seams on wall
   * faces, which stop a jump dead when the player is pressed against them.
   */
  private buildBodies(): void {
    this.buildSolidBlocks();
    for (let y = 0; y < this.heightTiles; y++) this.buildOneWayRuns(y);
  }

  private buildSolidBlocks(): void {
    /** Vertical spans still growing rightwards: "top,bottom" -> first column. */
    let open = new Map<string, number>();
    for (let x = 0; x <= this.widthTiles; x++) {
      const spans = new Set<string>();
      for (let y = 0, top = -1; y <= this.heightTiles; y++) {
        const solid = y < this.heightTiles && this.solidGrid.has(`${x},${y}`);
        if (solid && top < 0) top = y;
        if (!solid && top >= 0) {
          spans.add(`${top},${y}`);
          top = -1;
        }
      }
      for (const [span, start] of open) {
        if (spans.has(span)) continue;
        const [top, bottom] = span.split(',').map(Number);
        this.solids.add(this.bodyRect(start, top, x - start, bottom - top));
      }
      open = new Map([...spans].map((span) => [span, open.get(span) ?? x]));
    }
  }

  private buildOneWayRuns(y: number): void {
    let start = -1;
    for (let x = 0; x <= this.widthTiles; x++) {
      const matches = x < this.widthTiles && this.kindAt(x, y) === 'oneway';
      if (matches && start < 0) start = x;
      if (!matches && start >= 0) {
        this.addOneWay(this.bodyRect(start, y, x - start, 1));
        start = -1;
      }
    }
  }

  private bodyRect(x: number, y: number, w: number, h: number): Phaser.GameObjects.Rectangle {
    const size = this.tileSize;
    return this.scene.add.rectangle(
      (x + w / 2) * size,
      (y + h / 2) * size,
      w * size,
      h * size,
      0x000000,
      0,
    );
  }

  private spawnObjects(): void {
    for (const spec of this.def.objects ?? []) {
      const world = {
        ...spec,
        x: tileCenter(spec.x, this.tileSize),
        y: tileCenter(spec.y, this.tileSize),
      };

      const object = createEntity(this.scene, world);
      if (!object) continue;
      this.spawned.push(object);
      if (object instanceof Enemy && typeof spec.pace === 'number') {
        object.pace = spec.pace;
        object.speed *= spec.pace;
      }

      if (spec.type === 'goal') this.goal = object as Goal;
    }
  }
}

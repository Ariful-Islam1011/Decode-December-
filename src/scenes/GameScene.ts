import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveEnvironment, resolveTheme } from '@/config/theme';
import { createEnvironmentBackground } from '@/core/environmentArt';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { coinBurst, confetti, dust, explode, popText, sparkle } from '@/core/effects';
import type { Checkpoint } from '@/entities/Checkpoint';
import { createPlayer } from '@/content/player';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import type { MysteryBlock } from '@/entities/MysteryBlock';
import { audio } from '@/systems/AudioManager';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { RelayPad } from '@/entities/RelayPad';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { Shellbot } from '@/entities/enemies/Shellbot';
import { gameState, MAX_LIVES } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { Circuit, LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  relays: Phaser.Physics.Arcade.StaticGroup;
  mysteries: Phaser.Physics.Arcade.StaticGroup;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
}

const pickupKey = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`;

interface Respawn {
  x: number;
  y: number;
  /** Pickups already claimed this attempt. */
  taken: string[];
}

interface GameSceneData {
  levelId?: string;
  respawn?: Respawn;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  activeCircuit?: Circuit;
  private grounded = false;
  private nextIceSpark = 0;
  private finished = false;
  private checkpoint?: { x: number; y: number };
  private taken = new Set<string>();
  private nextThunder = 0;
  private dying = false;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.activeCircuit = undefined;
    this.grounded = false;
    this.nextIceSpark = 0;
    this.platformPrev.clear();
    const respawn = data.respawn;
    this.checkpoint = respawn && { x: respawn.x, y: respawn.y };
    this.taken = new Set(respawn?.taken);
    this.nextThunder = this.time.now + 7000;
    if (!respawn) gameState.startLevel(def.id);
    input.clearTransient();
    audio.stopEffects('confirm');
    audio.playMusic(def.environment ?? 'sun', def.environment);

    this.physics.world.gravity.y = TUNING.gravity;

    if (def.environment) {
      createEnvironmentBackground(this, def.environment);
    } else {
      createBackground(this, resolveTheme(def.theme), (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);
    }

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      relays: this.physics.add.staticGroup(),
      mysteries: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      checkpoints: this.physics.add.staticGroup(),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    this.restorePickups();
    const spawn = respawn ?? this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);
    this.player.setEnvironment(def.environment);

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    const grounded = this.player.body.blocked.down;
    const foot = this.player.body;
    const glossy =
      grounded &&
      this.levelDef.environment === 'ice' &&
      this.level.isGlossyAt(foot.center.x, foot.bottom + 1);
    if (glossy !== this.player.glossy) {
      this.player.glossy = glossy;
      bus.emit('surface:changed', { glossy });
    }
    if (grounded && !this.grounded) {
      this.player.land(time);
      audio.playSfx('land');
      dust(
        this,
        this.player.x,
        this.player.body.bottom,
        resolveEnvironment(this.levelDef.environment).accent,
      );
    }
    this.grounded = grounded;
    this.player.update(time, delta);
    // The level's left edge is a wall, not a pit.
    if (foot.left < 0) {
      this.player.x -= foot.left;
      foot.velocity.x = 0;
    }
    if (this.levelDef.environment === 'rain' && time >= this.nextThunder) {
      this.nextThunder = time + 11000 + Math.random() * 8000;
      this.cameras.main.flash(180, 190, 220, 255);
      audio.playSfx('thunder');
    }
    if (this.player.sliding && time >= this.nextIceSpark) {
      this.nextIceSpark = time + 165;
      sparkle(this, this.player.x, foot.bottom - 2, 0xc3f9ff, 2);
    }
    this.carryRiders();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);

    this.physics.add.collider(this.player, this.groups.mysteries, (_p, block) => {
      const mystery = block as MysteryBlock;
      const body = this.player.body;
      // Resolve the contact as a solid first. Only a hit from below pays out.
      if (
        this.finished ||
        this.dying ||
        !body.blocked.up ||
        body.prev.y < mystery.body.bottom - 1 ||
        Math.abs(body.top - mystery.body.bottom) > 1
      ) {
        return;
      }
      this.rewardMystery(mystery);
    });

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(
      this.groups.enemies,
      this.groups.enemies,
      undefined,
      (a, b) =>
        !(a as Enemy).aerial &&
        !(b as Enemy).aerial &&
        !this.isRollingShell(a as Enemy) &&
        !this.isRollingShell(b as Enemy),
    );

    this.physics.add.overlap(this.groups.enemies, this.groups.enemies, (a, b) => {
      if (this.dying || this.finished || gameState.lives <= 0) return;
      const first = a as Enemy;
      const second = b as Enemy;
      if (first === second || !first.alive || !second.alive) return;
      const target = this.isRollingShell(first)
        ? second
        : this.isRollingShell(second)
          ? first
          : undefined;
      if (!target) return;
      target.kill();
      gameState.addScore(target.claimPoints());
      audio.playSfx('enemyDeath');
      explode(this, target.x, target.y, 0xffcc84);
    });

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    this.physics.add.overlap(this.player, this.groups.relays, (_p, relay) => {
      if (!this.finished && !this.dying) (relay as RelayPad).activate();
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      const flag = object as Checkpoint;
      if (this.finished || this.dying || !flag.activate()) return;
      this.checkpoint = { x: flag.x, y: flag.y };
      audio.playSfx('checkpoint');
      sparkle(this, flag.x, flag.y - 24, 0x7ef2d0, 22);
      bus.emit('toast', { text: 'Checkpoint saved' });
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  routeCircuit(circuit: Circuit): boolean {
    if (circuit === this.activeCircuit) return false;
    this.activeCircuit = circuit;
    for (const child of this.groups.relays.getChildren()) {
      const relay = child as RelayPad;
      if (relay.circuit) relay.setPowered(relay.circuit === circuit);
    }
    bus.emit('circuit:changed', { circuit });
    return true;
  }

  private bindKeys(): void {
    const pause = (event: KeyboardEvent) => {
      if (!event.repeat) this.pauseGame();
    };
    this.input.keyboard?.on('keydown-ESC', pause);
    this.input.keyboard?.on('keydown-P', pause);
    this.input.keyboard?.on('keydown-R', () => {
      if (this.finished || this.dying) return;
      gameState.restartLevel();
      this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  private rewardMystery(block: MysteryBlock): void {
    if (block.spent || gameState.lives <= 0) return;
    if (block.reward === 'heart' && gameState.lives === MAX_LIVES) {
      bus.emit('toast', { text: 'HEARTS FULL' });
      return;
    }
    const reward = block.release();
    if (!reward) return;
    this.taken.add(pickupKey(block.x, block.y));
    sparkle(this, block.x, block.y - 18, reward === 'heart' ? 0xff9db4 : 0xffd166, 14);
    if (reward === 'coin') gameState.addCoin();
    else if (reward === 'score') gameState.addScore(100);
    else {
      gameState.restoreHeart();
    }
    audio.playSfx(reward === 'heart' ? 'heart' : 'mystery');
    const label = this.add
      .text(
        block.x,
        block.y - 26,
        reward === 'coin' ? '+1 coin' : reward === 'heart' ? '+1 heart' : '+100',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#d8ffef',
          stroke: '#182637',
          strokeThickness: 3,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.effects);
    this.tweens.add({
      targets: label,
      y: label.y - 18,
      alpha: 0,
      duration: 610,
      onComplete: () => label.destroy(),
    });
  }

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    this.taken.add(coin.key);
    audio.playSfx('coin');
    gameState.addCoin();
    coinBurst(this, coin.x, coin.y);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive || this.finished || this.dying || gameState.lives <= 0) return;

    const player = this.player;
    const stomping =
      enemy.stompable &&
      player.body.velocity.y > 40 &&
      player.body.bottom <= enemy.body.top + 18 &&
      (!enemy.aerial || player.body.velocity.y - enemy.body.velocity.y > 20);

    if (stomping) {
      enemy.stomp(this.time.now);
      audio.playSfx(enemy.alive ? 'stomp' : 'enemyDeath');
      player.bounce();
      const points = enemy.claimPoints();
      gameState.addScore(points);
      if (points) popText(this, enemy.x, enemy.y - 18, `+${points}`, '#e9d5ff');
      explode(this, enemy.x, enemy.y, 0xc39bff);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    if (enemy instanceof Shellbot && enemy.isSafeToTouch(this.time.now)) {
      if (enemy.kick(player.x, this.time.now)) audio.playSfx('shellKick');
      return;
    }
    if (!player.hurt(enemy.x, this.time.now)) return;
    audio.playSfx('hurt');
    explode(this, player.x, player.y, 0xff6b6b);
    this.cameras.main.shake(120, 0.006);
    if (!gameState.loseLife()) {
      this.dying = true;
      this.gameOver();
    }
  }

  private isRollingShell(enemy: Enemy): boolean {
    return enemy instanceof Shellbot && enemy.shellState === 'rolling';
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    audio.playSfx('spring');
    player.springBounce();
    sparkle(this, spring.x, spring.y - 8, 0xff8ba5, 12);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    audio.playSfx('death');
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.004);
    explode(this, this.player.x, Math.min(this.player.y, this.level.heightPx - 40), 0xff6b6b);

    this.time.delayedCall(780, () => {
      const respawn = this.checkpoint && { ...this.checkpoint, taken: [...this.taken] };
      if (alive && !respawn) gameState.restartLevel();
      if (alive) this.scene.restart({ levelId: this.levelDef.id, respawn });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;
    this.level.goal?.raiseFlag();
    audio.playSfx('victory');
    audio.playSfx('flag');
    confetti(this, this.player.x, this.player.y - 40);

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    if (outcome === 'gameover') {
      audio.stopEffects();
      audio.playSfx('gameover');
    }
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  pauseGame(): void {
    if (this.finished || this.dying || !this.scene.isActive() || this.scene.isActive(SCENES.PAUSE))
      return;
    this.scene.pause(SCENES.HUD);
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /** After a checkpoint respawn, claimed coins and blocks stay claimed. */
  private restorePickups(): void {
    for (const coin of [...this.groups.coins.getChildren()] as Coin[]) {
      if (this.taken.has(coin.key)) coin.destroy();
    }
    for (const block of this.groups.mysteries.getChildren() as MysteryBlock[]) {
      if (this.taken.has(pickupKey(block.x, block.y))) block.release();
    }
  }
}

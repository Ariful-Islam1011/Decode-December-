import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A collectible coin. Spins, bobs and glows; pops when collected.
 *
 * Coins live in `scene.groups.coins`, which the game scene overlaps against
 * the player. Add new collectibles the same way.
 */
export class Coin extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;
  /** Stable identity (spawn position) so a respawn can skip claimed coins. */
  readonly key: string;
  private readonly glow: Phaser.GameObjects.Image;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.coin, 0);
    this.key = `${Math.round(x)},${Math.round(y)}`;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.items);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(18, 18);
    this.body.setOffset(3, 3);

    scene.groups.coins.add(this);
    this.play({ key: 'coin-spin', startFrame: Math.floor(Math.random() * 6) });

    this.glow = scene.add
      .image(x, y, TEX.glow)
      .setTint(0xffc533)
      .setAlpha(0.35)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.items - 1);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.glow.destroy());

    // A tiny per-coin offset keeps a row of coins from bobbing in lockstep.
    scene.tweens.add({
      targets: [this, this.glow],
      y: y - 4,
      duration: 700,
      delay: Math.random() * 400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.glow.setVisible(false);
    this.scene.tweens.killTweensOf([this, this.glow]);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 18,
      alpha: 0,
      scale: 1.7,
      duration: 220,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}

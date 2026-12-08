import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/** A beacon that becomes the respawn point once touched. */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private active_ = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.checkpoint, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setName('checkpoint').setDepth(DEPTH.items);
    // The art is 64px tall and stands on the floor below this tile.
    this.setOrigin(0.5, 0.75);
    scene.groups.checkpoints.add(this);
    this.body.setSize(24, 64);
    this.body.setOffset(4, 0);
  }

  /** True only the first time. */
  activate(): boolean {
    if (this.active_) return false;
    this.active_ = true;
    this.setFrame(1);
    this.scene.tweens.add({ targets: this, scaleY: 1.18, duration: 110, yoyo: true });
    return true;
  }
}

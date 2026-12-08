import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/** A bottom-anchored exit with a separately animated signal pennant. */
export class Goal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private readonly flag: Phaser.GameObjects.Graphics;
  private raised = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.goal);
    this.setOrigin(0.5, 1);
    this.y += scene.level.tileSize / 2;
    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    const beam = scene.add
      .image(x, this.y - 82, TEX.glow)
      .setTint(0x7ef5d8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.items - 1)
      .setScale(3);
    scene.tweens.add({
      targets: beam,
      scale: 4.2,
      alpha: 0.4,
      duration: 800,
      yoyo: true,
      repeat: -1,
    });

    this.flag = scene.add
      .graphics({ x: x - 2, y: this.y - 30 })
      .setName('goal.flag')
      .setDepth(DEPTH.items + 1);
    this.flag.fillStyle(0x12283d).fillPoints(
      [
        { x: 0, y: -2 },
        { x: 29, y: -2 },
        { x: 24, y: 8 },
        { x: 29, y: 18 },
        { x: 0, y: 18 },
      ],
      true,
    );
    this.flag.fillStyle(0x7ef5d8).fillPoints(
      [
        { x: 1, y: 0 },
        { x: 26, y: 0 },
        { x: 21, y: 8 },
        { x: 26, y: 16 },
        { x: 1, y: 16 },
      ],
      true,
    );
    this.flag.fillStyle(0x275e70).fillRect(7, 4, 4, 8).fillRect(13, 6, 5, 4);
    this.flag.setAlpha(0.7);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.flag.destroy());
  }

  raiseFlag(): void {
    if (this.raised) return;
    this.raised = true;
    this.scene.tweens.add({
      targets: this.flag,
      y: this.y - 82,
      alpha: 1,
      duration: 360,
      ease: 'Quad.easeOut',
    });
  }
}

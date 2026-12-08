import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export abstract class FlyingEnemy extends Enemy {
  override readonly aerial = true;

  constructor(scene: GameScene, x: number, y: number, texture: string) {
    super(scene, x, y, texture, 0);
    scene.groups.enemies.add(this);
    const aura = scene.add
      .image(x, y, TEX.glow)
      .setTint(texture === TEX.drone ? 0x4fd8ff : 0xc05cff)
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.enemies - 1)
      .setScale(1.5);
    const follow = () => aura.setPosition(this.x, this.y);
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
    this.once('destroy', () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, follow);
      aura.destroy();
    });
    this.body.setAllowGravity(false).setSize(24, 18).setOffset(4, 7);
  }

  protected flyToward(x: number, y: number, speed: number): void {
    const dx = x - this.x;
    const dy = y - this.y;
    const distance = Math.hypot(dx, dy);
    const rate = Math.min(60, speed / Math.max(distance, 1));
    this.setVelocity(dx * rate, dy * rate);
    if (Math.abs(dx) > 2) this.setFlipX(dx < 0);
  }
}

import { TEX } from '@/core/textures';
import { FlyingEnemy } from './FlyingEnemy';
import type { GameScene } from '@/scenes/GameScene';

export class Drone extends FlyingEnemy {
  private phase = 0;

  constructor(
    scene: GameScene,
    private readonly homeX: number,
    private readonly homeY: number,
  ) {
    super(scene, homeX, homeY, TEX.drone);
    this.setName('enemy.drone').play('drone-flight');
    this.points = 125;
  }

  protected tick(_time: number, delta: number): void {
    this.phase += delta * 0.0021 * this.pace;
    this.flyToward(
      this.homeX + Math.sin(this.phase) * 46,
      this.homeY + Math.sin(this.phase * 2) * 5,
      115 * this.pace,
    );
  }
}

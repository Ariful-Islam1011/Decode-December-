import type Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { FlyingEnemy } from './FlyingEnemy';
import type { GameScene } from '@/scenes/GameScene';

type Flight = 'patrol' | 'warning' | 'dive' | 'recover';

export class Batbot extends FlyingEnemy {
  flightState: Flight = 'patrol';
  private phase = 0;
  private remaining = 0;
  private targetX = 0;
  private targetY = 0;
  private detectionCooldown = 0;
  private readonly warning: Phaser.GameObjects.Text;

  constructor(
    scene: GameScene,
    private readonly homeX: number,
    private readonly homeY: number,
  ) {
    super(scene, homeX, homeY, TEX.batbot);
    this.setName('enemy.batbot').play('batbot-flight');
    this.points = 150;
    this.warning = scene.add
      .text(homeX, homeY - 20, '!', {
        fontFamily: GAME.MONO,
        fontStyle: 'bold',
        fontSize: '15px',
        color: '#fff1bf',
        backgroundColor: '#62303c',
        padding: { x: 4, y: 1 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects)
      .setVisible(false);
    this.once('destroy', () => this.warning.destroy());
  }

  protected tick(time: number, delta: number): void {
    this.remaining -= delta;
    switch (this.flightState) {
      case 'patrol': {
        this.phase += delta * 0.002;
        this.flyToward(this.homeX + Math.sin(this.phase) * 35, this.homeY, 80);
        const player = (this.scene as GameScene).player;
        if (!player || player.dead || time < this.detectionCooldown) return;
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        if (Math.abs(dx) > 115 || dy < 30 || dy > 145) return;
        this.targetX = this.homeX + Math.max(-100, Math.min(100, player.x - this.homeX));
        this.targetY = Math.min(this.homeY + 115, player.y);
        this.flightState = 'warning';
        this.remaining = 420 / this.pace;
        this.setVelocity(0);
        this.warning.setPosition(this.x, this.y - 21).setVisible(true);
        this.setTint(0xffb476);
        break;
      }
      case 'warning':
        if (this.remaining > 0) return;
        this.warning.setVisible(false);
        this.clearTint();
        this.flightState = 'dive';
        this.remaining = 750;
        break;
      case 'dive':
        this.flyToward(this.targetX, this.targetY, 235 * this.pace);
        if (
          this.remaining <= 0 ||
          this.body.blocked.down ||
          this.body.blocked.left ||
          this.body.blocked.right ||
          Math.hypot(this.x - this.targetX, this.y - this.targetY) < 8
        ) {
          this.flightState = 'recover';
        }
        break;
      case 'recover':
        // Climb before crossing back over the patrol lane so ledge sides
        // cannot pin a returning bat at the bottom of the dive.
        this.flyToward(this.y > this.homeY + 4 ? this.x : this.homeX, this.homeY, 165);
        if (Math.hypot(this.x - this.homeX, this.y - this.homeY) < 5) {
          this.body.reset(this.homeX, this.homeY);
          this.phase = 0;
          this.flightState = 'patrol';
          this.detectionCooldown = time + 1450;
        }
    }
  }

  override kill(): void {
    this.warning.setVisible(false);
    this.clearTint();
    super.kill();
  }
}

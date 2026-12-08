import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { MysteryReward } from '@/levels/mysteryReward';
import type { GameScene } from '@/scenes/GameScene';

export class MysteryBlock extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;
  spent = false;
  private readonly pulse: Phaser.Tweens.Tween;
  private readonly traces: Phaser.GameObjects.Graphics;
  private readonly panel: Phaser.GameObjects.Rectangle;
  private readonly symbol: Phaser.GameObjects.Text;
  private readonly art: Phaser.GameObjects.Container;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    readonly reward: MysteryReward,
  ) {
    const size = scene.level.tileSize;
    super(scene, x, y, size, size, 0, 0);
    this.setName('block.mystery');
    scene.add.existing(this);
    scene.groups.mysteries.add(this);

    this.panel = scene.add
      .rectangle(0, 0, size - 2, size - 2, 0xe8960f)
      .setStrokeStyle(2, 0xffe9a0);
    const traces = scene.add.graphics();
    traces.fillStyle(0xffc53d).fillRect(-size / 2 + 3, -size / 2 + 3, size - 6, size / 2 - 3);
    traces.fillStyle(0x7a4300);
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) traces.fillCircle(dx * (size / 2 - 5), dy * (size / 2 - 5), 1.6);
    traces.lineStyle(1, 0xfff0b8);
    traces.lineBetween(-size / 2 + 4, -size / 2 + 6, 0, -size / 2 + 6);
    traces.lineBetween(0, size / 2 - 6, size / 2 - 4, size / 2 - 6);
    this.symbol = scene.add
      .text(0, 0, '?', {
        fontFamily: GAME.MONO,
        fontSize: `${Math.round(size * 0.63)}px`,
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#7a4300',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.art = scene.add.container(x, y, [this.panel, traces, this.symbol]).setDepth(DEPTH.items);
    this.pulse = scene.tweens.add({
      targets: this.symbol,
      scale: 1.2,
      duration: 480,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.traces = traces;
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.art.destroy());
  }

  release(): MysteryReward | undefined {
    if (this.spent) return;
    this.spent = true;
    this.pulse.stop();
    this.traces.setVisible(false);
    this.symbol.setScale(1);
    this.panel.setFillStyle(0x26354a).setStrokeStyle(2, 0x839bb0);
    this.symbol.setText('–').setColor('#b8cad3');
    this.scene.tweens.add({
      targets: this.art,
      y: this.y - 6,
      duration: 72,
      yoyo: true,
      ease: 'Sine.easeOut',
    });
    return this.reward;
  }
}

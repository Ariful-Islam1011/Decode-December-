import type { GameScene } from './GameScene';
import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { resolveEnvironment } from '@/config/theme';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState, MAX_LIVES } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toastExpiry?: Phaser.Time.TimerEvent;
  private toast!: Phaser.GameObjects.Text;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    const environment = resolveEnvironment(level?.environment);
    const accent = Phaser.Display.Color.IntegerToColor(environment.accent).rgba;
    this.add.rectangle(0, 0, GAME.WIDTH, 58, 0x0c162a, 0.97).setOrigin(0);
    this.add.rectangle(0, 57, GAME.WIDTH, 1, environment.accent, 0.62).setOrigin(0);
    const pills = this.add.graphics();
    for (const [x, w, color] of [
      [10, 76, 0xffd166],
      [90, 116, 0x8ab6ff],
      [808, 96, 0xff8fa0],
    ]) {
      pills.fillStyle(0x1b2c4a).fillRoundedRect(x, 11, w, 34, 17);
      pills.lineStyle(2, color, 0.7).strokeRoundedRect(x, 11, w, 34, 17);
    }
    this.add.sprite(28, 27, TEX.coin, 0).play('coin-spin');

    // Levels are long now: show how far the exit is.
    const goalX = level?.objects?.find((spec) => spec.type === 'goal')?.x ?? 1;
    this.add.rectangle(0, 58, GAME.WIDTH, 5, 0x0c162a, 0.7).setOrigin(0);
    const progress = this.add.rectangle(0, 58, GAME.WIDTH, 5, environment.accent).setOrigin(0);
    progress.setScale(0, 1);
    const track = this.trackProgress(progress, goalX);
    this.events.on(Phaser.Scenes.Events.UPDATE, track);
    this.coinsText = this.add
      .text(46, 27, '', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffe5a1',
      })
      .setOrigin(0, 0.5);
    this.scoreText = this.add
      .text(103, 27, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#dbe7ff',
      })
      .setOrigin(0, 0.5);

    this.add
      .text(480, 23, `${this.levelId}  ·  ${level?.name ?? ''}`, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.add
      .text(
        480,
        44,
        `${environment.symbol} ${environment.label.toUpperCase()}  /  ${level?.objective ?? 'Reach the exit'}`,
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: accent,
        },
      )
      .setOrigin(0.5);

    const hasCircuit = level?.objects?.some((spec) => spec.type === 'relay.pad' && spec.circuit);
    if (hasCircuit) {
      const circuit = this.add
        .text(752, 28, 'CIRCUIT OFF', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: accent,
          backgroundColor: '#1a2c46',
          padding: { x: 7, y: 5 },
        })
        .setOrigin(0.5);
      this.unsubscribers.push(
        bus.on('circuit:changed', ({ circuit: active }) => {
          circuit.setText(`CIRCUIT ${active} ON`);
          this.showToast(`Circuit ${active} powered`);
        }),
      );
    }
    this.livesText = this.add
      .text(GAME.WIDTH - 72, 27, '', {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#ffadb0',
      })
      .setOrigin(1, 0.5);
    this.add
      .rectangle(928, 29, 40, 36, 0x1a2c46)
      .setStrokeStyle(1, environment.accent, 0.7)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());
    this.add.rectangle(923, 29, 3, 14, 0xf0fbff);
    this.add.rectangle(933, 29, 3, 14, 0xf0fbff);

    this.toast = this.add
      .text(GAME.WIDTH / 2, 92, '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#ffffff',
        backgroundColor: '#0b1220cc',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();

    const surface =
      level?.environment === 'ice'
        ? this.add
            .text(218, 27, 'GLOSSY ICE', {
              fontFamily: GAME.MONO,
              fontSize: '12px',
              color: '#c6fff8',
            })
            .setOrigin(0, 0.5)
            .setVisible(false)
        : undefined;
    let previousLives = gameState.lives;
    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('surface:changed', ({ glossy }) => surface?.setVisible(glossy)),
      bus.on('lives:changed', ({ lives }) => {
        this.refreshStats();
        if (lives > previousLives) {
          this.tweens.killTweensOf(this.livesText);
          this.livesText.setScale(1.22);
          this.tweens.add({
            targets: this.livesText,
            scale: 1,
            duration: 300,
            ease: 'Back.easeOut',
          });
        }
        previousLives = lives;
      }),
      bus.on('toast', ({ text }) => this.showToast(text)),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.events.off(Phaser.Scenes.Events.UPDATE, track);
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.toastExpiry = undefined;
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private trackProgress(bar: Phaser.GameObjects.Rectangle, goalTile: number): () => void {
    return () => {
      const player = (this.scene.get(SCENES.GAME) as GameScene).player;
      if (player?.active) {
        bar.scaleX = Phaser.Math.Clamp(player.x / ((goalTile + 0.5) * GAME.TILE_SIZE), 0, 1);
      }
    };
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, MAX_LIVES - gameState.lives));
    this.livesText
      .setText((gameState.lives === 1 ? '!  ' : '') + filled + empty)
      .setColor(gameState.lives === 1 ? '#ffce85' : '#ffadb0');
  }

  private showToast(text: string): void {
    this.toastExpiry?.remove();
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.toastExpiry = this.time.delayedCall(3000, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    (this.scene.get(SCENES.GAME) as GameScene).pauseGame();
  }
}

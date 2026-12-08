import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveEnvironment } from '@/config/theme';
import { confetti } from '@/core/effects';
import { createEnvironmentBackground } from '@/core/environmentArt';
import { audio } from '@/systems/AudioManager';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

/** End-of-level / game-over screen. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    audio.stopEffects(complete ? 'victory' : 'gameover');
    audio.playMusic(data.outcome);
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    const environment = resolveEnvironment(level?.environment);
    const accent = complete ? environment.accent : 0xffa5a5;
    const accentCss = Phaser.Display.Color.IntegerToColor(accent).rgba;
    createEnvironmentBackground(this, level?.environment ?? 'sun');
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x080f21, 0.69).setOrigin(0);
    this.add.rectangle(480, 261, 660, 438, 0x101c32, 0.97).setStrokeStyle(2, accent, 0.76);
    this.add.rectangle(480, 42, 160, 4, accent);
    this.add
      .text(480, 76, `${data.levelId}  /  ${level?.name ?? ''}  /  ${environment.label}`, {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: accentCss,
      })
      .setOrigin(0.5);
    this.add
      .text(480, 133, complete ? (next ? 'Stage clear' : 'Circuit complete') : 'Game over', {
        fontFamily: GAME.FONT,
        fontSize: '59px',
        fontStyle: 'bold',
        color: '#f8fdff',
      })
      .setOrigin(0.5);
    if (complete) {
      for (const x of [180, 780]) confetti(this, x, 420);
      this.time.delayedCall(500, () => confetti(this, 480, 200));
    }
    const stats = [
      { label: 'COINS', value: data.coins },
      { label: 'SCORE', value: data.score },
      { label: 'LIVES', value: data.lives },
    ];
    stats.forEach(({ label, value }, i) => {
      const x = 292 + 188 * i;
      this.add.rectangle(x, 232, 166, 86, 0x1d304b).setStrokeStyle(1, accent, 0.28);
      this.add
        .text(x, 217, String(value), {
          fontFamily: GAME.FONT,
          fontSize: '32px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      this.add
        .text(x, 250, label, {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: accentCss,
        })
        .setOrigin(0.5);
    });
    if (complete && best) {
      this.add
        .text(480, 302, `STAGE BEST   ${best.coins} COINS   ·   ${best.score} PTS`, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#b0c4dc',
        })
        .setOrigin(0.5);
    }

    const confirm = () => {
      if (!complete) this.retry();
      else if (next) this.startNext(next.id);
      else this.toSelect();
    };
    new Button(
      this,
      480,
      369,
      !complete ? 'Retry stage' : next ? `Next: ${next.name}` : 'Level Select',
      {
        width: 324,
        primary: true,
        onClick: confirm,
      },
    );
    if (!complete) {
      new Button(this, 480, 429, 'Level Select', { width: 324, onClick: () => this.toSelect() });
    } else {
      new Button(this, 480, 429, 'Retry stage', { width: 324, onClick: () => this.retry() });
    }
    const enter = !complete ? 'Retry' : next ? 'Next' : 'Level Select';
    this.add
      .text(480, 508, `ENTER  ${enter}     R  Retry     ESC  Level Select`, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#dae8f2',
      })
      .setOrigin(0.5);
    this.input.keyboard?.on('keydown-ENTER', confirm);
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private startNext(levelId: string): void {
    audio.playSfx('confirm');
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    audio.playSfx('confirm');
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    audio.playSfx('back');
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}

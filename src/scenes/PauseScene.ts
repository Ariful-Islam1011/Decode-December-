import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveEnvironment } from '@/config/theme';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { audio } from '@/systems/AudioManager';
import { Button } from '@/ui/Button';
import { input } from '@/systems/InputManager';

type Volume = 'musicVolume' | 'sfxVolume';

/** Pause overlay above the frozen game and HUD. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private leaving = false;
  private muteButton!: Button;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    this.leaving = false;
    this.scene.bringToTop();
    input.clearTransient();
    audio.pauseMusic();
    audio.stopEffects();
    audio.playSfx('pause');

    const level = getLevel(this.levelId);
    const environment = resolveEnvironment(level?.environment);
    const accent = Phaser.Display.Color.IntegerToColor(environment.accent).rgba;
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x080f21, 0.76).setOrigin(0);
    this.add.rectangle(480, 266, 704, 438, 0x101d32).setStrokeStyle(2, environment.accent, 0.8);
    this.add.rectangle(480, 47, 160, 4, environment.accent);
    this.add
      .text(480, 80, `${this.levelId}  /  ${level?.name ?? ''}  /  ${environment.label}`, {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: accent,
      })
      .setOrigin(0.5);
    this.add
      .text(480, 126, 'Paused', {
        fontFamily: GAME.FONT,
        fontSize: '54px',
        fontStyle: 'bold',
        color: '#f8fdff',
      })
      .setOrigin(0.5);
    this.add.rectangle(455, 310, 1, 236, 0x39536d);
    this.add.text(498, 189, 'AUDIO', {
      fontFamily: GAME.MONO,
      fontSize: '13px',
      color: accent,
    });

    new Button(this, 300, 232, 'Resume', {
      width: 248,
      primary: true,
      onClick: () => this.resume(),
    });
    new Button(this, 300, 292, 'Restart level', { width: 248, onClick: () => this.restart() });
    new Button(this, 300, 352, 'Level Select', { width: 248, onClick: () => this.quit() });

    this.muteButton = new Button(this, 645, 230, '', {
      width: 292,
      height: 38,
      onClick: () => this.toggleMute(),
    });
    this.refreshMute();
    this.createVolume('Music volume', 'musicVolume', 292, environment.accent);
    this.createVolume('Effects volume', 'sfxVolume', 372, environment.accent);

    this.add
      .text(480, 452, 'ESC / P  Resume       R  Restart       Q  Level Select       M  Mute', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#d8e7f5',
      })
      .setOrigin(0.5);

    const keyboard = this.input.keyboard;
    const resume = (event: KeyboardEvent) => {
      if (!event.repeat) this.resume();
    };
    keyboard?.on('keydown-ESC', resume);
    keyboard?.on('keydown-P', resume);
    keyboard?.on('keydown-R', () => this.restart());
    keyboard?.on('keydown-Q', () => this.quit());
    keyboard?.on('keydown-M', (event: KeyboardEvent) => {
      if (!event.repeat) this.toggleMute();
    });
  }

  private createVolume(label: string, channel: Volume, y: number, accent: number): void {
    const x = 553;
    const width = 184;
    this.add.text(500, y - 41, label, {
      fontFamily: GAME.FONT,
      fontSize: '15px',
      color: '#e3edf6',
    });
    const readout = this.add
      .text(788, y - 41, '', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#edf8ff',
      })
      .setOrigin(1, 0);
    this.add.rectangle(x, y, width, 10, 0x39536d).setOrigin(0, 0.5);
    const fill = this.add.rectangle(x, y, width, 10, accent).setOrigin(0, 0.5);
    const refresh = () => {
      const value = audio.preferences[channel];
      fill.setScale(value, 1);
      readout.setText(`${Math.round(value * 100)}%`);
    };
    const change = (value: number) => {
      if (channel === 'musicVolume') audio.setMusicVolume(value);
      else audio.setSfxVolume(value);
      refresh();
    };
    this.add
      .rectangle(x, y, width, 42, 0, 0)
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        change(Math.round(((pointer.x - x) / width) * 20) / 20);
      });
    new Button(this, 518, y, '−', {
      width: 40,
      height: 40,
      onClick: () => change(audio.preferences[channel] - 0.05),
    });
    new Button(this, 769, y, '+', {
      width: 40,
      height: 40,
      onClick: () => change(audio.preferences[channel] + 0.05),
    });
    refresh();
  }

  private toggleMute(): void {
    audio.setMuted(!audio.preferences.muted);
    this.refreshMute();
  }

  private refreshMute(): void {
    this.muteButton.setLabel(audio.preferences.muted ? 'Muted  ·  Unmute' : 'Sound on  ·  Mute');
  }

  private resume(): void {
    if (this.leaving) return;
    this.leaving = true;
    input.clearTransient();
    audio.resumeMusic();
    audio.playSfx('resume');
    this.scene.resume(SCENES.GAME);
    this.scene.resume(SCENES.HUD);
    this.scene.stop();
  }

  private restart(): void {
    gameState.restartLevel();
    this.leave(SCENES.GAME);
  }

  private quit(): void {
    this.leave(SCENES.LEVEL_SELECT);
  }

  private leave(target: string): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.playSfx(target === SCENES.GAME ? 'confirm' : 'back');
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(target, { levelId: this.levelId });
  }
}

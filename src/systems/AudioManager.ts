import type Phaser from 'phaser';
import {
  AUDIO_MANIFEST,
  type AudioManifest,
  type MusicCue,
  type Sfx,
} from '@/config/audioManifest';
import type { EnvironmentType } from '@/types';
import { AudioSettings } from './AudioSettings';

type Sound = Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;
type Loop = { requested?: string; sound?: Sound };

function audioKey(path: string): string {
  return `decodify-audio:${path}`;
}

function browserSettings(): AudioSettings {
  try {
    return new AudioSettings(globalThis.localStorage);
  } catch {
    return new AudioSettings();
  }
}

export class AudioManager {
  private game?: Phaser.Game;
  private readonly music: Loop = {};
  private readonly ambience: Loop = {};
  private readonly effects = new Map<Sfx, Sound>();
  private paused = false;
  private started = false;

  constructor(
    private readonly manifest: AudioManifest = AUDIO_MANIFEST,
    private readonly settings = browserSettings(),
  ) {}

  get preferences() {
    return this.settings.current;
  }

  preload(scene: Phaser.Scene): void {
    const paths = new Set([
      ...Object.values(this.manifest.music),
      ...Object.values(this.manifest.ambience),
      ...Object.values(this.manifest.sfx),
    ]);
    for (const path of paths) {
      if (!path) continue;
      scene.load.audio(
        audioKey(path),
        import.meta.env.BASE_URL + path.split('/').map(encodeURIComponent).join('/'),
      );
    }
  }

  attach(game: Phaser.Game): void {
    this.game = game;
    game.sound?.on('unlocked', this.refresh);
    game.events.once('destroy', () => {
      game.sound?.off('unlocked', this.refresh);
      this.stopMusic();
      this.stopEffects();
      this.started = false;
      this.game = undefined;
    });
  }

  /** Called on the title's Enter, Space, or pointer interaction. */
  begin(): void {
    this.started = true;
    // Phaser unlocks its backend on the same gesture. If still locked, its
    // unlocked event retries the requested loops once the context is ready.
    this.refresh();
  }

  playMusic(cue: MusicCue, environment?: EnvironmentType): void {
    this.paused = false;
    this.music.requested = this.manifest.music[cue];
    this.ambience.requested = environment && this.manifest.ambience[environment];
    this.refresh();
  }

  stopMusic(): void {
    for (const loop of [this.music, this.ambience]) {
      loop.requested = undefined;
      loop.sound?.destroy();
      loop.sound = undefined;
    }
  }

  pauseMusic(): void {
    this.paused = true;
    this.music.sound?.pause();
    this.ambience.sound?.pause();
  }

  resumeMusic(): void {
    this.paused = false;
    this.refresh();
  }

  playSfx(event: Sfx): void {
    const path = this.manifest.sfx[event];
    const { muted, sfxVolume } = this.preferences;
    if (!path || muted || sfxVolume === 0) return;
    const playing = this.effects.get(event);
    if (playing) {
      playing.play({ volume: sfxVolume });
      return;
    }
    const sound = this.createSound(path);
    if (!sound) return;
    this.effects.set(event, sound);
    sound.once('complete', () => {
      this.effects.delete(event);
      sound.destroy();
    });
    if (!sound.play({ volume: sfxVolume })) {
      this.effects.delete(event);
      sound.destroy();
    }
  }

  stopEffects(except?: Sfx): void {
    for (const [event, sound] of this.effects) {
      if (event === except) continue;
      sound.destroy();
      this.effects.delete(event);
    }
  }

  setMuted(muted: boolean): void {
    this.settings.update({ muted });
    this.updateVolume();
  }

  setMusicVolume(musicVolume: number): void {
    this.settings.update({ musicVolume });
    this.updateVolume();
  }

  setSfxVolume(sfxVolume: number): void {
    this.settings.update({ sfxVolume });
    this.updateVolume();
  }

  private createSound(path: string): Sound | undefined {
    const game = this.game;
    const key = audioKey(path);
    if (!this.started || !game?.sound || game.sound.locked || !game.cache.audio.exists(key)) return;
    return game.sound.add(key) as Sound;
  }

  private refresh = (): void => {
    const { musicVolume } = this.preferences;
    this.syncLoop(this.music, musicVolume);
    this.syncLoop(this.ambience, musicVolume * 0.35);
  };

  private syncLoop(loop: Loop, volume: number): void {
    if (!loop.requested || loop.sound?.key !== audioKey(loop.requested)) {
      loop.sound?.destroy();
      loop.sound = undefined;
    }
    if (this.paused || !loop.requested) return;
    if (loop.sound) {
      if (loop.sound.isPaused) loop.sound.resume();
      return;
    }
    const sound = this.createSound(loop.requested);
    if (!sound) return;
    if (sound.play({ loop: true, volume, mute: this.preferences.muted })) loop.sound = sound;
    else sound.destroy();
  }

  private updateVolume(): void {
    const { muted, musicVolume, sfxVolume } = this.preferences;
    this.music.sound?.setVolume(musicVolume).setMute(muted);
    this.ambience.sound?.setVolume(musicVolume * 0.35).setMute(muted);
    for (const sound of this.effects.values()) sound.setVolume(sfxVolume).setMute(muted);
  }
}

export const audio = new AudioManager();

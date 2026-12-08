import type { EnvironmentType } from '@/types';

export type Sfx =
  | 'jump'
  | 'land'
  | 'coin'
  | 'stomp'
  | 'heart'
  | 'iceSlide'
  | 'shellKick'
  | 'hurt'
  | 'death'
  | 'spring'
  | 'relay'
  | 'circuit'
  | 'mystery'
  | 'victory'
  | 'gameover'
  | 'select'
  | 'confirm'
  | 'back'
  | 'locked'
  | 'pause'
  | 'resume'
  | 'enemyDeath'
  | 'checkpoint'
  | 'flag'
  | 'bridge'
  | 'thunder';

export type MusicCue = EnvironmentType | 'menu' | 'complete' | 'gameover';
type AudioPath = `music/${string}` | `audio/${string}`;

export interface AudioManifest {
  music: Partial<Record<MusicCue, AudioPath>>;
  ambience: Partial<Record<EnvironmentType, AudioPath>>;
  sfx: Partial<Record<Sfx, AudioPath>>;
}

// Files live under public/. See docs/AUDIO_ASSETS.md.
export const AUDIO_MANIFEST: AudioManifest = {
  music: {
    menu: 'music/menu_music.wav',
    sun: 'music/sunny_theme.wav',
    rain: 'music/rainy_theme.wav',
    fog: 'music/fog_theme.wav',
    ice: 'music/ice_theme.wav',
    complete: 'music/victory_music.wav',
    gameover: 'music/game_over_music.wav',
  },
  ambience: {
    sun: 'audio/ambience/forest.wav',
    rain: 'audio/ambience/rain.wav',
    fog: 'audio/ambience/cave_fog.wav',
    ice: 'audio/ambience/snow.wav',
  },
  sfx: {
    jump: 'audio/sfx/jump.wav',
    land: 'audio/sfx/landing.wav',
    coin: 'audio/sfx/coin.wav',
    stomp: 'audio/sfx/stomp.wav',
    heart: 'audio/sfx/powerup.wav',
    shellKick: 'audio/sfx/stomp.wav',
    hurt: 'audio/sfx/hurt.wav',
    death: 'audio/sfx/player_death.wav',
    spring: 'audio/sfx/spring.wav',
    relay: 'audio/sfx/relay.wav',
    circuit: 'audio/sfx/switch.wav',
    mystery: 'audio/sfx/mystery_box.wav',
    victory: 'audio/sfx/victory.wav',
    gameover: 'audio/sfx/gameover.wav',
    select: 'audio/sfx/menu_select.wav',
    confirm: 'audio/sfx/menu_confirm.wav',
    back: 'audio/sfx/menu_back.wav',
    locked: 'audio/sfx/menu_back.wav',
    pause: 'audio/sfx/menu_select.wav',
    resume: 'audio/sfx/menu_confirm.wav',
    enemyDeath: 'audio/sfx/enemy_death.wav',
    checkpoint: 'audio/sfx/checkpoint.wav',
    flag: 'audio/sfx/flag.wav',
    bridge: 'audio/sfx/bridge.wav',
    thunder: 'audio/ambience/thunder.wav',
  },
};

import Phaser from 'phaser';
import { TEX } from '@/core/textures';
import type { PlayerSpec } from '@/content/player';

/**
 * Animation definitions, built from the player spec so that swapping the hero
 * sheet is a data change rather than a code change.
 */
export function registerAnimations(scene: Phaser.Scene, spec: PlayerSpec): void {
  const frames = (indices: number[]) => indices.map((frame) => ({ key: spec.texture, frame }));

  for (const [key, frame] of Object.entries(spec.poses ?? {})) {
    create(scene, `player-${key}`, frames([frame]), 1, 0);
  }
  for (const key of [TEX.drone, TEX.batbot]) {
    create(
      scene,
      `${key}-flight`,
      [0, 1, 2, 3].map((frame) => ({ key, frame })),
      14,
      -1,
    );
  }
  create(
    scene,
    'coin-spin',
    [0, 1, 2, 3, 4, 5].map((frame) => ({ key: TEX.coin, frame })),
    10,
    -1,
  );
  create(scene, 'player-idle', frames(spec.anims.idle), 3, -1);
  create(scene, 'player-run', frames(spec.anims.run), spec.runFrameRate, -1);
  create(scene, 'player-jump', frames(spec.anims.jump), 1, 0);
  create(scene, 'player-fall', frames(spec.anims.fall), 1, 0);
  create(scene, 'player-hurt', frames(spec.anims.hurt), 1, 0);

  for (const key of [TEX.walker, TEX.shellbot, TEX.frostCrawler]) {
    create(
      scene,
      `${key}-walk`,
      [0, 1].map((frame) => ({ key, frame })),
      6,
      -1,
    );
  }
}

function create(
  scene: Phaser.Scene,
  key: string,
  frames: Phaser.Types.Animations.AnimationFrame[],
  frameRate: number,
  repeat: number,
): void {
  if (scene.anims.exists(key)) return;
  scene.anims.create({ key, frames, frameRate, repeat });
}

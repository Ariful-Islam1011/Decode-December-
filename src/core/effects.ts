import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';

/** One-shot particle effects. Every emitter removes itself when finished. */
function emit(
  scene: Phaser.Scene,
  x: number,
  y: number,
  texture: string,
  count: number,
  config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig,
  life = 900,
): void {
  const emitter = scene.add.particles(x, y, texture, { ...config, emitting: false });
  emitter.setDepth(DEPTH.effects);
  emitter.explode(count);
  scene.time.delayedCall(life, () => emitter.destroy());
}

function ring(scene: Phaser.Scene, x: number, y: number, color: number): void {
  const circle = scene.add.circle(x, y, 9).setStrokeStyle(3, color).setDepth(DEPTH.effects);
  scene.tweens.add({
    targets: circle,
    scale: 2.8,
    alpha: 0,
    duration: 300,
    ease: 'Quad.easeOut',
    onComplete: () => circle.destroy(),
  });
}

export function sparkle(
  scene: Phaser.Scene,
  x: number,
  y: number,
  tint: number,
  count: number,
): void {
  emit(scene, x, y, TEX.spark, count, {
    speed: { min: 50, max: 210 },
    lifespan: { min: 280, max: 620 },
    gravityY: 260,
    scale: { start: 1, end: 0 },
    rotate: { min: 0, max: 360 },
    blendMode: 'ADD',
    tint,
  });
}

export function popText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  color: string,
): void {
  const label = scene.add
    .text(x, y, text, {
      fontFamily: GAME.MONO,
      fontSize: '14px',
      fontStyle: 'bold',
      color,
      stroke: '#14203a',
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(DEPTH.effects);
  scene.tweens.add({
    targets: label,
    y: y - 28,
    alpha: 0,
    duration: 650,
    ease: 'Quad.easeOut',
    onComplete: () => label.destroy(),
  });
}

export function coinBurst(scene: Phaser.Scene, x: number, y: number): void {
  ring(scene, x, y, 0xffe27a);
  sparkle(scene, x, y, 0xffd24a, 12);
  emit(scene, x, y, TEX.glow, 1, {
    lifespan: 260,
    scale: { start: 0.6, end: 2 },
    alpha: { start: 0.9, end: 0 },
    blendMode: 'ADD',
    tint: 0xffc533,
  });
  popText(scene, x, y - 14, '+10', '#ffe58f');
}

export function dust(scene: Phaser.Scene, x: number, y: number, tint: number): void {
  emit(scene, x, y - 2, TEX.particle, 7, {
    speedX: { min: -80, max: 80 },
    speedY: { min: -45, max: -5 },
    lifespan: 320,
    scale: { start: 0.9, end: 0.1 },
    alpha: { start: 0.65, end: 0 },
    tint,
  });
}

export function explode(scene: Phaser.Scene, x: number, y: number, tint: number): void {
  ring(scene, x, y, tint);
  sparkle(scene, x, y, tint, 14);
  emit(scene, x, y, TEX.particle, 10, {
    speed: { min: 30, max: 110 },
    lifespan: 480,
    scale: { start: 1.8, end: 0 },
    alpha: { start: 0.6, end: 0 },
    tint: [tint, 0xffffff, 0x8b93ad],
  });
}

export function confetti(scene: Phaser.Scene, x: number, y: number): void {
  emit(
    scene,
    x,
    y,
    TEX.confetti,
    80,
    {
      speed: { min: 120, max: 380 },
      angle: { min: 220, max: 320 },
      lifespan: 1500,
      gravityY: 420,
      rotate: { start: 0, end: 540 },
      scale: { start: 1, end: 0.6 },
      tint: [0xff6b8b, 0xffd166, 0x7ef2d0, 0x8ab6ff, 0xc39bff],
    },
    1700,
  );
}

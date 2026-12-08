import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  drone: 'drone',
  batbot: 'batbot',
  shellbot: 'shellbot',
  frostCrawler: 'frost-crawler',
  glossyIce: 'glossy-ice',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  spark: 'spark',
  glow: 'glow',
  confetti: 'confetti',
  checkpoint: 'checkpoint',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
} as const;

/** The default hero extends the original eight frames with expression and movement poses. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 14;

type Ctx = CanvasRenderingContext2D;

export function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

function shade(ctx: Ctx, y: number, h: number, from: string, to: string): CanvasGradient {
  const gradient = ctx.createLinearGradient(0, y, 0, y + h);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  return gradient;
}

const INK = '#141a30';

/** Fill the current path, then outline it so sprites read against any sky. */
function paint(ctx: Ctx, fill: string | CanvasGradient, line = 2): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.stroke();
  }
}

function poly(ctx: Ctx, points: number[]): void {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
}

/** A glossy cartoon eye with an angry brow. */
function eye(ctx: Ctx, x: number, y: number, side: number, iris = '#2a1030'): void {
  circle(ctx, x, y, 3.6);
  paint(ctx, '#ffffff', 1);
  circle(ctx, x + 0.6, y + 0.5, 1.9);
  paint(ctx, iris, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y - 1, 1, 1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 3.5 * side, y - 5.5);
  ctx.lineTo(x + 3 * side, y - 3);
  ctx.stroke();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  for (let i = 0; i < 3; i++) {
    const x = 1 + i * 10;
    poly(ctx, [x, 28, x + 5, i === 1 ? 9 : 13, x + 10, 28]);
    paint(ctx, shade(ctx, 10, 18, '#ffffff', '#8d98b8'), 1.5);
    poly(ctx, [x + 3, 18, x + 5, i === 1 ? 9 : 13, x + 7, 18]);
    paint(ctx, '#ff5d73', 0);
  }
  rounded(ctx, 1, 26, 30, 5, 2);
  paint(ctx, shade(ctx, 26, 5, '#7b3550', '#3a1830'), 1.5);
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  rounded(ctx, 3, 26, 26, 5, 2);
  paint(ctx, shade(ctx, 26, 5, '#98a6c4', '#3b4560'), 1.5);
  ctx.lineCap = 'round';
  for (const [color, width] of [
    [INK, 5],
    ['#ffd166', 2.5],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(9, 26);
    ctx.lineTo(23, 23);
    ctx.lineTo(9, 20);
    ctx.lineTo(23, 17);
    ctx.stroke();
  }
  rounded(ctx, 3, 10, 26, 8, 4);
  paint(ctx, shade(ctx, 10, 8, '#ff9db8', '#e02d62'), 1.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(7, 12, 9, 2);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

/** Six frames of a spinning star coin. */
function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 144, 24);
  [1, 0.78, 0.42, 0.16, 0.42, 0.78].forEach((width, i) => {
    ctx.save();
    ctx.translate(i * 24 + 12, 12);
    ctx.scale(width, 1);
    circle(ctx, 0, 0, 10.5);
    paint(ctx, shade(ctx, -10, 20, '#fff1a8', '#e78a00'), 0);
    ctx.strokeStyle = '#8a4b00';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    circle(ctx, 0, 0, 7);
    paint(ctx, shade(ctx, -7, 14, '#ffb81f', '#ffe36e'), 0);
    const star: number[] = [];
    for (let p = 0; p < 10; p++) {
      const angle = (p * Math.PI) / 5 - Math.PI / 2;
      const radius = p % 2 ? 2.4 : 5.4;
      star.push(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    poly(ctx, star);
    paint(ctx, '#fffbe0', 0);
    ctx.restore();
  });
}

function drawCheckpoint(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 64);
  [false, true].forEach((on, i) => {
    ctx.save();
    ctx.translate(i * 32, 0);
    rounded(ctx, 6, 57, 20, 7, 3);
    paint(ctx, shade(ctx, 57, 7, '#8995b5', '#343e5c'), 1.5);
    rounded(ctx, 13, 14, 6, 45, 3);
    paint(ctx, '#aab6d6', 1.5);
    poly(ctx, [18, 18, 31, 24, 18, 31]);
    paint(ctx, on ? '#52e8b8' : '#6b7391', 1.5);
    circle(ctx, 16, 10, 8);
    paint(ctx, shade(ctx, 2, 16, on ? '#eafff8' : '#c3c9da', on ? '#1fd39c' : '#59617c'), 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 6, 3, 3);
    ctx.restore();
  });
}

function drawGoal(ctx: Ctx): void {
  ctx.fillStyle = '#101e33';
  ctx.fillRect(2, 86, 28, 10);
  ctx.fillRect(7, 21, 7, 66);
  ctx.fillRect(4, 11, 24, 19);
  ctx.fillStyle = '#456f85';
  ctx.fillRect(14, 25, 4, 61);
  ctx.fillRect(3, 86, 26, 3);
  ctx.fillStyle = '#acfbe5';
  ctx.fillRect(7, 14, 18, 12);
  ctx.fillRect(10, 7, 12, 3);
  ctx.fillRect(13, 2, 6, 3);
  ctx.fillStyle = '#173950';
  ctx.fillRect(10, 18, 6, 3);
  ctx.fillRect(15, 21, 3, 2);
  ctx.fillRect(18, 16, 3, 5);
  ctx.fillStyle = '#ffd49a';
  for (let y = 40; y < 83; y += 13) ctx.fillRect(7, y, 5, 3);
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // antenna
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // body
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  // visor
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  // feet
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side: a horned slime
  ctx.clearRect(0, 0, 64, 32);
  [0, 2].forEach((squash, i) => {
    ctx.save();
    ctx.translate(i * 32, 0);
    const top = 9 - squash;
    for (const x of [i ? 8 : 6, i ? 18 : 20]) {
      rounded(ctx, x, 26, 8, 5, 2.5);
      paint(ctx, '#4b2a91', 1.5);
    }
    poly(ctx, [7, top + 7, 6, top - 5, 13, top + 2]);
    paint(ctx, '#ffd166', 1.5);
    poly(ctx, [25, top + 7, 26, top - 5, 19, top + 2]);
    paint(ctx, '#ffd166', 1.5);
    ctx.beginPath();
    ctx.moveTo(3, 27);
    ctx.bezierCurveTo(2, top - 4, 30, top - 4, 29, 27);
    ctx.closePath();
    paint(ctx, shade(ctx, top, 20, '#d6a8ff', '#6a32d6'));
    eye(ctx, 11, top + 10, 1);
    eye(ctx, 21, top + 10, -1);
    rounded(ctx, 10, 21, 12, 5, 2);
    paint(ctx, '#3b1260', 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 21, 2, 2);
    ctx.fillRect(18, 21, 2, 2);
    ctx.restore();
  });
}

function drawHero(ctx: Ctx): void {
  const ink = '#111a31';
  for (let i = 0; i < HERO_FRAME_COUNT; i++) {
    ctx.save();
    ctx.translate(i * HERO_FRAME_SIZE, 0);
    const run = i >= 1 && i <= 4;
    const step = run ? i - 1 : 0;
    const low = i === 8 || i === 10 || i === 13 ? 2 : 0;
    const lean = i === 11 || i === 12 ? -2 : run ? 1 : 0;
    const helmetY = 6 + low + (run ? step % 2 : 0);
    const boot = (x: number, y: number) => {
      ctx.fillStyle = ink;
      ctx.fillRect(x, y, 7, 5);
      ctx.fillStyle = '#68839b';
      ctx.fillRect(x + 1, y + 1, 5, 2);
    };
    boot(run ? [7, 11, 14, 9][step] : i === 6 ? 6 : 9, i === 5 ? 24 : run && step % 2 ? 25 : 26);
    boot(
      run ? [17, 14, 10, 16][step] : i === 12 ? 20 : 17,
      i === 5 ? 22 : run && step % 2 === 0 ? 25 : 26,
    );

    // Utility suit, chin and sleeves.
    ctx.fillStyle = ink;
    ctx.fillRect(8 + lean, 16 + low, 17, 11 - low);
    ctx.fillRect(5 + lean, i === 5 ? 13 : 19, 5, 6);
    ctx.fillStyle = i === 7 ? '#f17574' : '#d98956';
    ctx.fillRect(9 + lean, 18 + low, 15, 8 - low);
    ctx.fillStyle = '#ffc876';
    ctx.fillRect(10 + lean, 19 + low, 7, 4);
    ctx.fillRect(6 + lean, i === 5 ? 14 : 20, 3, 4);

    // Amber helmet and a visor with separate expression and glint pixels.
    const head = 7 + lean;
    ctx.fillStyle = ink;
    ctx.fillRect(head + 3, helmetY - 2, 15, 17);
    ctx.fillRect(head, helmetY + 1, 21, 11);
    ctx.fillStyle = '#e89e53';
    ctx.fillRect(head + 4, helmetY - 1, 13, 15);
    ctx.fillRect(head + 1, helmetY + 2, 19, 9);
    ctx.fillStyle = '#fff0a2';
    ctx.fillRect(head + 4, helmetY, 10, 2);
    ctx.fillRect(head + 2, helmetY + 2, 3, 2);
    ctx.fillStyle = '#233d57';
    ctx.fillRect(head + 5, helmetY + 4, 15, 8);
    ctx.fillStyle = '#47728b';
    ctx.fillRect(head + 6, helmetY + 5, 13, 1);
    ctx.fillStyle = i === 7 ? '#ff9e9f' : '#dafff3';
    for (const x of [9, 15]) {
      ctx.fillRect(head + x, helmetY + 6, 2, i === 9 || i === 13 ? 1 : i === 6 ? 4 : 3);
    }
    ctx.fillStyle = '#ef6379';
    ctx.fillRect(head + 2, helmetY + 13, 18, 3);
    ctx.fillRect(head - (run || i === 6 ? 5 : 3), helmetY + (i === 6 ? 10 : 13), 7, 3);
    ctx.fillStyle = '#ff9aa2';
    ctx.fillRect(head + 5, helmetY + 13, 10, 1);
    ctx.restore();
  }
}

function drawAircraft(ctx: Ctx, bat: boolean): void {
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(i * 32, 0);
    if (bat) {
      const w = [7, 3, 11, 17][i];
      for (const dir of [-1, 1]) {
        const x = (n: number) => 16 + dir * n;
        poly(ctx, [x(4), 13, x(15), w, x(14), w + 11, x(11), w + 7, x(9), w + 12, x(5), 22]);
        paint(ctx, shade(ctx, w, 14, '#b779f0', '#4b2478'), 1.5);
        poly(ctx, [x(3), 13, x(8), 4, x(9), 15]);
        paint(ctx, '#5d2f96', 1.5);
      }
      circle(ctx, 16, 18, 9);
      paint(ctx, shade(ctx, 9, 18, '#8f5ac9', '#2d1650'));
      eye(ctx, 12, 17, 1, '#ff2f5e');
      eye(ctx, 20, 17, -1, '#ff2f5e');
      poly(ctx, [12, 22, 14, 26, 15, 22]);
      paint(ctx, '#ffffff', 0);
      poly(ctx, [17, 22, 18, 26, 20, 22]);
      paint(ctx, '#ffffff', 0);
    } else {
      const blade = [28, 20, 10, 20][i];
      rounded(ctx, 16 - blade / 2, 4, blade, 3, 1.5);
      paint(ctx, '#d6fbff', 1);
      ctx.fillStyle = INK;
      ctx.fillRect(15, 6, 3, 6);
      for (const x of [2, 24]) {
        rounded(ctx, x, 15, 6, 9, 3);
        paint(ctx, '#ff8a4c', 1.5);
      }
      rounded(ctx, 6, 10, 20, 18, 9);
      paint(ctx, shade(ctx, 10, 18, '#8ff0ff', '#176a94'));
      rounded(ctx, 9, 14, 14, 9, 4);
      paint(ctx, '#0c1830', 0);
      circle(ctx, 16, 18.5, 3.2);
      paint(ctx, '#ff3b5c', 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(15, 16, 2, 2);
      circle(ctx, 16, 29, i % 2 ? 2 : 3);
      paint(ctx, '#ffd166', 0);
    }
    ctx.restore();
  }
}

function drawGroundRobot(ctx: Ctx, frost: boolean): void {
  const count = frost ? 2 : 4;
  for (let frame = 0; frame < count; frame++) {
    ctx.save();
    ctx.translate(frame * 32, 0);
    const shell = frame >= 2;
    const top = shell ? 17 : 11;
    for (const x of [frame % 2 ? 6 : 4, frame % 2 ? 19 : 21]) {
      rounded(ctx, x, 27, 8, 4, 2);
      paint(ctx, '#2b3350', 1.5);
    }
    if (frost) {
      for (const x of [3, 11, 19]) {
        poly(ctx, [x, 17, x + 5, 1, x + 10, 17]);
        paint(ctx, shade(ctx, 1, 16, '#ffffff', '#52bfe8'), 1.5);
      }
    }
    ctx.beginPath();
    ctx.moveTo(2, 28);
    ctx.bezierCurveTo(2, top - 5, 30, top - 5, 30, 28);
    ctx.closePath();
    paint(ctx, shade(ctx, top, 18, frost ? '#bdeeff' : '#b6f27a', frost ? '#2c6fa8' : '#237a4c'));
    if (shell) {
      // Hexagon plates say "safe to kick".
      poly(ctx, [11, 20, 16, 17, 21, 20, 21, 24, 16, 26, 11, 24]);
      paint(ctx, '#ffd166', 1.5);
      if (frame === 3) {
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(0, 21, 6, 2);
        ctx.fillRect(26, 25, 6, 2);
      }
    } else {
      eye(ctx, 11, 20, 1, frost ? '#0b4f7a' : '#2a1030');
      eye(ctx, 21, 20, -1, frost ? '#0b4f7a' : '#2a1030');
    }
    ctx.restore();
  }
}

function drawGlossyIce(ctx: Ctx): void {
  ctx.fillStyle = '#2f6686';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#cafffb';
  ctx.fillRect(0, 0, 32, 3);
  ctx.fillStyle = '#6de0ef';
  ctx.fillRect(0, 3, 32, 6);
  ctx.fillStyle = '#d8fff9';
  ctx.fillRect(3, 5, 12, 2);
  ctx.fillRect(19, 4, 7, 2);
  ctx.strokeStyle = '#83e2ee';
  ctx.beginPath();
  ctx.moveTo(5, 17);
  ctx.lineTo(12, 11);
  ctx.lineTo(20, 12);
  ctx.lineTo(28, 7);
  ctx.stroke();
  ctx.fillStyle = '#25465e';
  ctx.fillRect(0, 29, 32, 3);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 144, 24, drawCoin);
  addStripFrames(scene, TEX.coin, 6, 24);
  makeCanvas(scene, TEX.checkpoint, 64, 64, drawCheckpoint);
  if (scene.textures.get(TEX.checkpoint).frameTotal <= 1) {
    scene.textures.get(TEX.checkpoint).add(0, 0, 0, 0, 32, 64);
    scene.textures.get(TEX.checkpoint).add(1, 0, 32, 0, 32, 64);
  }
  makeCanvas(scene, TEX.spark, 12, 12, (ctx) => {
    poly(ctx, [6, 0, 7.5, 4.5, 12, 6, 7.5, 7.5, 6, 12, 4.5, 7.5, 0, 6, 4.5, 4.5]);
    paint(ctx, '#ffffff', 0);
  });
  makeCanvas(scene, TEX.glow, 32, 32, (ctx) => {
    const gradient = ctx.createRadialGradient(16, 16, 2, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
  });
  makeCanvas(scene, TEX.confetti, 6, 9, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 6, 9);
  });
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero and walker are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
  makeCanvas(scene, TEX.drone, 128, 32, (ctx) => drawAircraft(ctx, false));
  makeCanvas(scene, TEX.batbot, 128, 32, (ctx) => drawAircraft(ctx, true));
  makeCanvas(scene, TEX.glossyIce, 32, 32, drawGlossyIce);
  addStripFrames(scene, TEX.drone, 4, 32);
  addStripFrames(scene, TEX.batbot, 4, 32);
  makeCanvas(scene, TEX.shellbot, 128, 32, (ctx) => drawGroundRobot(ctx, false));
  makeCanvas(scene, TEX.frostCrawler, 64, 32, (ctx) => drawGroundRobot(ctx, true));
  addStripFrames(scene, TEX.shellbot, 4, 32);
  addStripFrames(scene, TEX.frostCrawler, 2, 32);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}

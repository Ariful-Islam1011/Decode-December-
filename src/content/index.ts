import { registerEntity } from '@/core/Registry';
import { Checkpoint } from '@/entities/Checkpoint';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { MysteryBlock } from '@/entities/MysteryBlock';
import { isMysteryReward } from '@/levels/mysteryReward';
import { Npc } from '@/entities/Npc';
import { RelayPad } from '@/entities/RelayPad';
import { readRelayBridge } from '@/levels/relayBridge';
import { Drone } from '@/entities/enemies/Drone';
import { Batbot } from '@/entities/enemies/Batbot';
import { FrostCrawler } from '@/entities/enemies/FrostCrawler';
import { Shellbot } from '@/entities/enemies/Shellbot';
import { Walker } from '@/entities/enemies/Walker';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));
registerEntity('enemy.drone', (scene, spec) => new Drone(scene, spec.x, spec.y));
registerEntity('enemy.batbot', (scene, spec) => new Batbot(scene, spec.x, spec.y));
registerEntity('enemy.shellbot', (scene, spec) => new Shellbot(scene, spec.x, spec.y));
registerEntity('enemy.frostCrawler', (scene, spec) => new FrostCrawler(scene, spec.x, spec.y));

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));
registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------------- PARTICIPANT ZONE ___ */

registerEntity('block.mystery', (scene, spec) =>
  isMysteryReward(spec.reward) ? new MysteryBlock(scene, spec.x, spec.y, spec.reward) : null,
);

registerEntity('relay.pad', (scene, spec) => {
  const bridge = readRelayBridge(spec);
  if (
    !bridge ||
    bridge.bridgeX + bridge.bridgeLength > scene.level.widthTiles ||
    bridge.bridgeY >= scene.level.heightTiles
  ) {
    console.warn('[relay.pad] Invalid bridge coordinates or length.');
    return null;
  }
  return new RelayPad(scene, spec.x, spec.y, bridge);
});

// TODO(workshop): register your NPC here (challenge 1).
// TODO(workshop): register your enemy here (challenge 2).
// TODO(workshop): register your collectible here (challenge 6).
//
// One line each. The walkthroughs are in docs/CHALLENGES.md.
//
// Pattern:
//   import { MyThing } from '@/entities/MyThing';
//   registerEntity('my.thing', (scene, spec) => new MyThing(scene, spec.x, spec.y));

/**
 * A second NPC type. Copy this pattern for your own characters.
 *
 *   import { MysteryBlock } from '@/entities/MysteryBlock';
import { isMysteryReward } from '@/levels/mysteryReward';
import { Npc } from '@/entities/Npc';
 *
 *   registerEntity('npc.smith', (scene, spec) =>
 *     new Npc(scene, spec.x, spec.y, {
 *       name: 'Smith',
 *       lines: ['I fix things.', 'Mostly things I broke.'],
 *     }),
 *   );
 *
 * Then in any level JSON:
 *
 *   { "type": "npc.smith", "x": 12, "y": 13 }
 */

/**
 * Your first enemy. Copy `Walker` (src/entities/enemies/Walker.ts) to a new
 * file, change how it moves, then register it here.
 *
 *   import { MySlime } from '@/entities/enemies/MySlime';
 *   registerEntity('enemy.slime', (scene, spec) => new MySlime(scene, spec.x, spec.y));
 */

// Nothing else needed: importing this file runs the registrations.

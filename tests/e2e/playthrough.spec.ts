import { expect, test } from '@playwright/test';
import type { MovingPlatform } from '../../src/entities/MovingPlatform';
import type { GameScene } from '../../src/scenes/GameScene';

/**
 * A simple autopilot proves the extended part of every stage can be crossed
 * with real physics, starting at the first checkpoint. Enemies are removed:
 * this checks level geometry, not combat. The autopilot hops over lift gaps:
 * lifts move on wall-clock time, which a fast-stepped test cannot follow.
 */
for (const stage of [1, 2, 3, 4]) {
  test(`stage ${stage} can be completed from first checkpoint to exit`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/');
    await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Title'));
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('LevelSelect'));
    await page.keyboard.press('KeyU');
    await page.keyboard.press(`Digit${stage}`);
    await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Game'));

    const outcome = await page.evaluate(() => {
      const game = window.__DECODIFY__!;
      const scene = game.scene.getScene('Game') as GameScene;
      game.loop.sleep();
      scene.groups.enemies.clear(true, true);
      game.scene.getScene('Game').sys.setVisible(false);
      const first = scene.groups.checkpoints.getChildren()[0] as Phaser.Physics.Arcade.Image;
      scene.player.body.reset(first.x, first.y);
      const key = (type: string, code: string) =>
        window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
      const held = new Set<string>();
      const hold = (code: string, down: boolean) => {
        if (down === held.has(code)) return;
        if (down) held.add(code);
        else held.delete(code);
        key(down ? 'keydown' : 'keyup', code);
      };
      const bodies = () =>
        [
          ...scene.level.solids.getChildren(),
          ...scene.level.oneways.getChildren(),
          ...scene.groups.platforms.getChildren(),
        ]
          .map((object) => object.body as Phaser.Physics.Arcade.Body)
          .filter((body) => body.enable);
      const spikeAt = (x: number, y: number) =>
        scene.levelDef.map[Math.floor(y / 32)]?.[Math.floor(x / 32)] === '^';

      let now = game.loop.now;
      let furthest = 0;
      let stuck = 0;
      const trail: string[] = [];
      for (let frame = 0; frame < 60 * 240; frame++) {
        now += 1000 / 60;
        game.step(now, 1000 / 60);
        if (game.scene.isActive('Result')) return 'complete';
        const player = scene.player;
        const body = player.body;
        if (player.dead) return `died at tile ${Math.round(player.x / 32)} from ${trail.slice(-6)}`;
        stuck = player.x > furthest + 1 ? 0 : stuck + 1;
        furthest = Math.max(furthest, player.x);
        if (stuck > 900)
          return `stuck at tile ${Math.round(player.x / 32)} from ${trail.slice(-8)}`;

        if (!body.blocked.down) {
          hold('ArrowRight', true);
          continue;
        }
        hold('Space', false);
        const at = `${Math.round(player.x / 32)}/${Math.round(body.bottom / 32)}`;
        if (trail.at(-1) !== at) trail.push(at);
        const lifts = scene.groups.platforms.getChildren() as MovingPlatform[];
        const supported = (x: number) =>
          bodies().some((b) => x >= b.left && x < b.right && Math.abs(b.top - body.bottom) < 6);
        const lift = lifts.find(
          ({ body: l }) => l.right > body.right && l.left - body.right < 420,
        )?.body;
        const edge = !supported(body.center.x + 12);
        if (lift && !supported(body.center.x + 80)) {
          const spec = scene.levelDef.objects!.find(
            (o) => o.type === 'platform.moving' && (o.x + Number(o.dx) + 3) * 32 > body.right,
          )!;
          player.body.reset((spec.x + Number(spec.dx) + 3.5) * 32, 14.5 * 32);
          continue;
        }
        hold('ArrowRight', true);
        // Walk, rather than leap, off a high ledge onto clear ground.
        const clearBelow = [20, 60, 100, 140].every(
          (dx) =>
            scene.level.isSolidAt(body.center.x + dx, 15.5 * 32) &&
            !spikeAt(body.center.x + dx, 14.5 * 32),
        );
        const drop = body.bottom < 400 && clearBelow;
        const spikes = spikeAt(body.right + 14, body.bottom - 8);
        const wall = scene.level.isSolidAt(body.right + 22, body.bottom - 6);
        if ((edge && !drop) || spikes || wall) hold('Space', true);
      }
      return 'timed out';
    });
    expect(outcome).toBe('complete');
  });
}

test('dying after a checkpoint respawns there; R returns to the start', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Title'));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('LevelSelect'));
  await page.keyboard.press('Digit1');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Game'));
  const state = () =>
    page.evaluate(() => {
      const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
      return {
        tile: Math.floor(scene.player.x / 32),
        coins: scene.groups.coins.getLength(),
      };
    });
  const start = await state();
  const flag = await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const coin = scene.groups.coins.getChildren()[0] as Phaser.Physics.Arcade.Sprite;
    scene.player.body.reset(coin.x, coin.y);
    return (scene.groups.checkpoints.getChildren()[0] as Phaser.Physics.Arcade.Image).x;
  });
  await expect.poll(async () => (await state()).coins).toBe(start.coins - 1);
  await page.evaluate((x) => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    scene.player.body.reset(x, 460);
  }, flag);
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    scene.player.body.reset(scene.player.x, 900);
  });
  await page.waitForFunction(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    return !scene.player.dead && scene.player.y < 600;
  });
  expect(await state()).toEqual({ tile: Math.floor(flag / 32), coins: start.coins - 1 });
  await page.keyboard.press('KeyR');
  await expect.poll(state).toEqual(start);
});

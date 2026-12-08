import { expect, test, type Page } from '@playwright/test';
import type Phaser from 'phaser';
import type { GameScene } from '../../src/scenes/GameScene';
import type { LevelDef } from '../../src/types';

async function openLevelSelect(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Title'));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('LevelSelect'));
}

async function waitForLevel(page: Page, id: string): Promise<void> {
  await page.waitForFunction((levelId) => {
    const game = window.__DECODIFY__!;
    return (
      game.scene.isActive('Game') &&
      (game.scene.getScene('Game') as GameScene).levelDef.id === levelId
    );
  }, id);
}

async function startFogboundRuins(page: Page): Promise<void> {
  await openLevelSelect(page);
  await page.keyboard.press('KeyU');
  await page.keyboard.press('Digit3');
  await waitForLevel(page, '1-3');
}

async function bridges(page: Page) {
  return page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    return scene.level.oneways
      .getChildren()
      .filter((object) => object.name === 'relay.bridge')
      .slice(0, 3) // the opening section's bridges
      .map((object) => {
        const rect = object as Phaser.GameObjects.Rectangle;
        return {
          enabled: (rect.body as Phaser.Physics.Arcade.StaticBody).enable,
          opacity: rect.fillAlpha,
        };
      });
  });
}

test('judge unlock, keyboard navigation, and pointer selection survive reopening and restarting Level Select', async ({
  page,
}) => {
  await openLevelSelect(page);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.__DECODIFY__!.scene.isActive('LevelSelect'))).toBe(true);

  await page.keyboard.press('KeyU');
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null')?.unlocked),
    )
    .toEqual(['1-1', '1-2', '1-3', '1-4']);

  // U retains the selected card on the wrapped left edge.
  await page.keyboard.press('Enter');
  await waitForLevel(page, '1-4');

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('Pause'));
  await page.keyboard.press('KeyQ');
  await page.waitForFunction(() => window.__DECODIFY__?.scene.isActive('LevelSelect'));
  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('LevelSelect');
    scene.scene.restart();
  });
  const card = await page.evaluate(() => {
    const game = window.__DECODIFY__!;
    const scene = game.scene.getScene('LevelSelect');
    const container = scene.children
      .getChildren()
      .find(
        (object) =>
          object.type === 'Container' &&
          (object as Phaser.GameObjects.Container).list.some(
            (child) => (child as Phaser.GameObjects.Text).text === '1-2',
          ),
      ) as Phaser.GameObjects.Container;
    const canvas = game.canvas.getBoundingClientRect();
    return {
      x: canvas.left + (container.x * canvas.width) / game.scale.width,
      y: canvas.top + (container.y * canvas.height) / game.scale.height,
    };
  });
  await page.mouse.click(card.x, card.y);
  await waitForLevel(page, '1-2');
});

test('four cards fit inside the canvas without overlap', async ({ page }) => {
  await openLevelSelect(page);
  const layout = await page.evaluate(() => {
    const game = window.__DECODIFY__!;
    const scene = game.scene.getScene('LevelSelect') as Phaser.Scene & {
      cards: { level: LevelDef; frame: Phaser.GameObjects.Rectangle }[];
    };
    return {
      width: game.scale.width,
      cards: scene.cards.map(({ frame }) => {
        const x = frame.parentContainer.x;
        return { left: x - frame.width / 2, right: x + frame.width / 2 };
      }),
    };
  });
  expect(layout.cards).toHaveLength(4);
  let previousRight = 0;
  for (const { left, right } of layout.cards) {
    expect(left).toBeGreaterThan(previousRight);
    expect(right).toBeLessThan(layout.width);
    previousRight = right;
  }
});

test('relay bodies match the platform, activate once per pad, and reset on restart', async ({
  page,
}) => {
  await startFogboundRuins(page);
  const inactive = await bridges(page);
  expect(inactive).toHaveLength(3);
  expect(inactive.every((bridge) => !bridge.enabled && bridge.opacity < 1)).toBe(true);

  // Drop above the first ghost bridge. The player must fall through its top.
  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    scene.player.body.reset(280, 445);
  });
  await page.waitForFunction(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    return scene.player.body.top > 488;
  });

  // Real overlap while standing on the first pad. Several physics ticks must
  // leave exactly one pulse and the same three bridge bodies.
  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    scene.player.body.reset(144, 467);
  });
  await expect
    .poll(() => bridges(page))
    .toEqual([{ enabled: true, opacity: 1 }, ...inactive.slice(1)]);
  const firstBridge = await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    const body = scene.level.oneways.getChildren().find((object) => object.name === 'relay.bridge')!
      .body as Phaser.Physics.Arcade.StaticBody;
    return [body.left, body.top, body.width, body.height];
  });
  expect(firstBridge).toEqual([192, 480, 256, 8]);
  await page.waitForFunction(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game');
    return !scene.children.getByName('relay.pulse');
  });

  // Launch through the powered bridge from underneath and land on its top.
  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    scene.player.body.reset(280, 518);
    scene.player.body.setVelocityY(-620);
  });
  await page.waitForFunction(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    return scene.player.body.bottom < 465;
  });
  await page.waitForFunction(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    return scene.player.body.blocked.down && Math.abs(scene.player.body.bottom - 480) < 1;
  });

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    scene.player.body.reset(560, 467);
  });
  await expect
    .poll(() => bridges(page))
    .toEqual([{ enabled: true, opacity: 1 }, { enabled: true, opacity: 1 }, inactive[2]]);

  await page.evaluate(() => {
    const scene = window.__DECODIFY__!.scene.getScene('Game') as GameScene;
    scene.player.body.reset(1040, 467);
  });
  await expect
    .poll(() => bridges(page))
    .toEqual([{ enabled: true, opacity: 1 }, inactive[1], { enabled: true, opacity: 1 }]);
  expect(
    await page.evaluate(() => {
      const game = window.__DECODIFY__!;
      return (game.scene.getScene('Game') as GameScene).activeCircuit;
    }),
  ).toBe('B');

  await page.keyboard.press('KeyR');
  await expect.poll(() => bridges(page)).toEqual(inactive);
});

test('Fogbound Ruins opening is passable with ordinary movement and jumps', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startFogboundRuins(page);

  // Use the real keyboard and Phaser steps with a fixed clock so a CI frame
  // delay cannot move the player several pixels past a jump's takeoff point.
  let time = await page.evaluate(() => {
    const game = window.__DECODIFY__!;
    game.loop.sleep();
    return game.loop.now;
  });
  const advance = async (target?: number) => {
    const step = await page.evaluate(
      ({ now, target }) => {
        const game = window.__DECODIFY__!;
        const scene = game.scene.getScene('Game') as GameScene;
        const delta = 1000 / 60;
        for (let frame = 0; frame < 180; frame++) {
          now += delta;
          game.step(now, delta);
          if (
            target === undefined
              ? game.scene.isActive('Result')
              : scene.player.x >= target || scene.player.dead
          ) {
            break;
          }
        }
        return { now, x: scene.player.x, dead: scene.player.dead };
      },
      { now: time, target },
    );
    time = step.now;
    if (target !== undefined) {
      expect(step.dead).toBe(false);
      expect(step.x).toBeGreaterThanOrEqual(target);
    }
  };
  const jump = async (from: number, to: number) => {
    await advance(from);
    await page.keyboard.down('Space');
    await advance(to);
    await page.keyboard.up('Space');
  };

  await page.keyboard.down('ArrowRight');
  // Walk over the first bridge. Jump up onto the second.
  await jump(605, 792);
  // The third crossing has an inset, higher bridge and a separate jump off.
  await jump(1095, 1282);
  await jump(1320, 1510);
  // Jump the pair of spikes. Full-level completion is covered in playthrough.spec.ts.
  await jump(1580, 1720);
  await page.keyboard.up('ArrowRight');
  expect(errors).toEqual([]);
});

import { expect, test, type Page } from '@playwright/test';
import { autoplayVictory } from '#tests/support/autoplayVictory.ts';

test('WP-153 ARCH-720: browser autoplay exports a replayable command log', async ({ page }) => {
  await page.goto('/?seed=42&debug=1');
  await page.waitForFunction(() => '__game' in window);
  const { log, hash } = await page.evaluate(async () => {
    const { __game } = window as Window & {
      __game?: {
        autoplay: (rounds: number) => Promise<void>;
        exportCommandLog: () => string;
        hash: () => string;
      };
    };
    if (!__game) throw new Error('Debug API missing');
    await __game.autoplay(1);
    return { log: __game.exportCommandLog(), hash: __game.hash() };
  });
  expect(JSON.parse(log)).toMatchObject({
    setup: { seed: '42' },
    rulesetHash: expect.any(String),
    commands: [],
    autoplayTurns: [{ at: 0, hash }],
  });
});

test('WP-153 ARCH-670 VIC-910: autoplay saves each completed round', async ({ page }) => {
  await page.goto('/?seed=42&debug=1');
  await page.waitForFunction(() => '__game' in window);
  await page.evaluate(() => {
    const { __game } = window as Window & {
      __game?: { autoplay: (rounds: number) => Promise<void> };
    };
    if (!__game) throw new Error('Debug API missing');
    return __game.autoplay(2);
  });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<number[]>((resolve, reject) => {
            const open = indexedDB.open('game4x', 2);
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const db = open.result;
              const request = db.transaction('saves').objectStore('saves').getAll();
              request.onerror = () => reject(request.error);
              request.onsuccess = () => {
                db.close();
                const turns = request.result
                  .filter(({ kind }) => kind === 'auto')
                  .map(({ meta }) => Number(meta.turn));
                resolve(turns.sort((a, b) => a - b));
              };
            };
          }),
      ),
    )
    .toEqual([2, 3]);
});

async function loadVictoryFixture(page: Page) {
  const { save } = await autoplayVictory(true);
  await page.goto('/?seed=42&debug=1');
  await page.evaluate(
    ({ record, bytes }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('game4x', 2);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('saves', 'readwrite');
          tx.objectStore('saves').put({
            ...record,
            data: new Blob([Uint8Array.from(bytes)], { type: 'application/gzip' }),
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    {
      record: { id: save.id, kind: save.kind, meta: save.meta },
      bytes: Array.from(new Uint8Array(await save.data.arrayBuffer())),
    },
  );
  await page.reload();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Loaded Turn 1.');
}

test('WP-160 UI-220 UI-950: autoplay victory restores the hidden interface', async ({ page }) => {
  await loadVictoryFixture(page);
  await page.getByRole('button', { name: /Hide interface/ }).click();
  await expect(page.getByRole('button', { name: 'Show interface' })).toBeVisible();
  await page.evaluate(() => {
    const { __game } = window as Window & {
      __game?: { autoplay: (rounds: number) => Promise<void> };
    };
    return __game!.autoplay(1);
  });
  const banner = page.getByRole('dialog', { name: 'Victory banner' });
  await expect(banner.getByRole('heading', { name: /Victory/ })).toBeVisible();
  await expect(page.locator('main')).not.toHaveClass(/hud-hidden/);
  await banner.getByRole('button', { name: 'View end screen' }).click();
  const end = page.getByRole('region', { name: 'End screen', exact: true });
  await expect(end).toBeVisible();
  await end.getByRole('button', { name: 'Main menu' }).click();
  await expect(page.getByText('Game menu', { exact: true })).toBeVisible();
});

test('WP-153 VIC-800 WP-158-AC1 WP-158-AC2 WP-158-AC5 UI-950: autoplay victory opens the end screen and records the Hall of Fame', async ({
  page,
}) => {
  await loadVictoryFixture(page);
  const panel = page.getByRole('complementary', { name: 'AI debug overlays' });
  await panel.getByRole('button', { name: 'Autoplay 1 round' }).click();
  const banner = page.getByRole('dialog', { name: 'Victory banner' });
  await expect(banner.getByText('Let us have peace.', { exact: true })).toBeVisible();
  await expect(banner.getByText('— Ulysses S. Grant', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Autoplay 1 round', includeHidden: true }),
  ).toBeDisabled();
  const screenshots = async (name: string) => {
    if (!process.env.WP158_END_SCREENSHOTS) return;
    for (const [width, height] of [
      [1280, 720],
      [1024, 600],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.screenshot({
        path: `${process.env.WP158_END_SCREENSHOTS}/${name}-${width}x${height}.png`,
      });
    }
  };
  await screenshots('victory-banner');
  await banner.getByRole('button', { name: 'View end screen' }).click();
  const end = page.getByRole('region', { name: 'End screen', exact: true });
  await expect(end.getByRole('heading', { name: 'Final table' })).toBeVisible();
  await expect(end.getByRole('row').filter({ hasText: 'Winner' })).toHaveCount(1);
  await screenshots('end-summary');
  await end.getByRole('button', { name: 'Graphs' }).click();
  await end.getByLabel('Series').selectOption({ label: 'Science' });
  await expect(end.getByRole('img', { name: 'Science by civilization and turn' })).toBeVisible();
  await screenshots('end-graphs');
  await end.getByRole('button', { name: 'Timeline' }).click();
  const victoryMark = end.getByRole('listitem').filter({ hasText: 'Victory' }).first();
  await expect(victoryMark).toBeVisible();
  await screenshots('end-timeline');
  await victoryMark.getByRole('button', { name: 'Turn 1' }).click();
  await expect(end.getByRole('img', { name: 'Strategic replay map, turn 1' })).toBeVisible();
  await screenshots('end-replay');
  await end.getByRole('button', { name: 'Hall of Fame' }).click();
  await expect(end.getByText(/Victory · Domination · Turn 1/)).toBeVisible();
  await screenshots('end-hall-of-fame');
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<unknown>((resolve, reject) => {
            const open = indexedDB.open('game4x', 2);
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const db = open.result;
              const request = db.transaction('hallOfFame').objectStore('hallOfFame').getAll();
              request.onerror = () => reject(request.error);
              request.onsuccess = () => {
                db.close();
                resolve(request.result);
              };
            };
          }),
      ),
    )
    .toMatchObject([{ gameId: 'autoplay-win', humanResult: 'victory', victoryType: 'domination' }]);
  await end.getByRole('button', { name: 'Keep playing' }).click();
  await expect(end).toBeHidden();
  await expect(panel.getByText('Planned on turn 1')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Autoplay 1 round' })).toBeEnabled();
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  await expect(page.getByRole('status')).toHaveText('City founded.');
  const menu = page.getByText('Game menu', { exact: true });
  await menu.click();
  await page.getByRole('button', { name: 'End screen', exact: true }).click();
  await expect(end.getByRole('heading', { name: 'Final table' })).toBeVisible();
  await expect(end.getByRole('button', { name: 'Keep playing' })).toHaveCount(0);
  await end.getByRole('button', { name: 'Replay' }).click();
  await expect(end.getByRole('listitem').filter({ hasText: 'City founded' })).toHaveCount(2);
  await page.keyboard.press('Escape');
  const board = page.getByRole('region', { name: 'World map' });
  await expect(board).toBeVisible();
  await menu.click();
  await page.getByRole('button', { name: 'End screen', exact: true }).click();
  await end.getByRole('button', { name: 'Back to game' }).click();
  await expect(board).toBeVisible();
});

test('WP-153 WP-153-AC3 AI-950 AI-960: debug autoplay supplies selectable worker overlays', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await expect(page.getByRole('heading', { name: 'AI debug overlays' })).toHaveCount(0);
  await page.goto('/?seed=42&debug=1');
  const panel = page.getByRole('complementary', { name: 'AI debug overlays' });
  await expect(panel.getByText('Play a round to collect the first AI batch.')).toBeVisible();
  await panel.getByRole('button', { name: 'Autoplay 1 round' }).click();
  await expect(panel.getByText('Planned on turn 1')).toBeVisible();
  const civilization = panel.getByLabel('Civilization');
  await expect(civilization.getByRole('option', { name: 'Free Cities' })).toBeAttached();
  await civilization.selectOption({ label: 'Korea' });
  await expect(panel.locator('pre')).toContainText('"posture"');
  await panel.getByLabel('Layer').selectOption('influence');
  await expect(panel.getByText('Heat map', { exact: false })).toBeVisible();
  const diagnostics = await page.evaluate(() => {
    const { __game } = window as Window & {
      __game?: {
        errors: string[];
        getState: () => { civs: { isHuman: boolean }[] };
        getAI: () => unknown[];
      };
    };
    return {
      errors: __game?.errors,
      players: __game?.getState().civs.filter(({ isHuman }) => isHuman).length,
      batches: __game?.getAI().length,
    };
  });
  expect(diagnostics).toEqual({ errors: [], players: 1, batches: 4 });
});

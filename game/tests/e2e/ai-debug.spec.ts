import { expect, test } from '@playwright/test';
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

test('WP-153 VIC-800: browser autoplay records a domination victory in the Hall of Fame', async ({
  page,
}) => {
  const { save } = await autoplayVictory();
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
  const panel = page.getByRole('complementary', { name: 'AI debug overlays' });
  await panel.getByRole('button', { name: 'Autoplay 1 round' }).click();
  await expect(panel.getByText('Planned on turn 1')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Autoplay 1 round' })).toBeDisabled();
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

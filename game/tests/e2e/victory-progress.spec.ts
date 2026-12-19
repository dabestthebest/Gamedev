import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { victoryProgressSave } from '#tests/support/victoryProgress.ts';

async function loadFixture(page: Page, warned: boolean, continued: boolean | 'culture') {
  const { id, kind, meta, data } = await victoryProgressSave(warned, continued);
  await page.goto('/');
  await expect(page.getByText('Game menu', { exact: true })).toBeVisible();
  await page.evaluate(
    ({ id, kind, meta, bytes }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('game4x', 2);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('saves', 'readwrite');
          tx.objectStore('saves').put({ id, kind, meta, data: new Blob([Uint8Array.from(bytes)]) });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    { id, kind, meta, bytes: Array.from(new Uint8Array(await data.arrayBuffer())) },
  );
  await page.reload();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Loaded Turn 172.');
  await page.getByText('Game menu', { exact: true }).click();
}

test('UI-580: Utopia is complete after a culture victory', async ({ page }) => {
  await loadFixture(page, false, 'culture');
  await page.keyboard.press('F8');
  const panel = page.getByRole('dialog', { name: 'Victory progress' });
  await expect(panel.getByRole('row', { name: /^Greece/ })).toContainText('Utopia: Done');
  await expect(panel.getByRole('row', { name: /^Korea/ })).toContainText('Utopia: Not started');
});

test('WP-158-AC1 WP-158-AC2 WP-158-AC4 UI-950: Retire has a defeat quote and autosaves before loading', async ({
  page,
}) => {
  await page.goto('/?seed=wp-158-retire');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quicksave', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Saved Turn 1.');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Retire game' }).click();
  const banner = page.getByRole('dialog', { name: 'Victory banner' });
  await expect(banner.getByRole('heading', { name: 'Defeat · Retired' })).toBeVisible();
  await expect(banner.getByText('To strive, to seek, to find, and not to yield.')).toBeVisible();
  await expect(banner.getByText('— Alfred, Lord Tennyson')).toBeVisible();
  if (process.env.WP158_END_SCREENSHOTS) {
    for (const [width, height] of [
      [1280, 720],
      [1024, 600],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.screenshot({
        path: `${process.env.WP158_END_SCREENSHOTS}/defeat-banner-${width}x${height}.png`,
      });
    }
  }
  await banner.getByRole('button', { name: 'View end screen' }).click();
  const end = page.getByRole('region', { name: 'End screen', exact: true });
  await expect(end.getByRole('button', { name: 'Keep playing' })).toHaveCount(0);
  await end.getByRole('button', { name: 'Main menu' }).click();
  await page.getByRole('button', { name: /^Civilopedia:/ }).click();
  const civilopedia = page.getByRole('dialog', { name: 'Civilopedia' });
  await expect(civilopedia).toBeVisible();
  await civilopedia.getByRole('button', { name: 'Close' }).click();
  await end.getByRole('button', { name: 'Load a save' }).click();
  const saved = page.getByRole('list', { name: 'Saved games' });
  const autosaves = saved.getByText(/· auto · Turn 1/);
  await expect(autosaves).toHaveCount(1);
  await saved.getByRole('button', { name: 'Load Quicksave', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Loaded Turn 1.');
  await expect(end).toBeHidden();
  await expect(autosaves).toHaveCount(2);
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
]) {
  const size = `${viewport.width}x${viewport.height}`;
  test(`WP-158-AC2 UI-580: victory progress masks unknown rivals and shows warnings and the decided result at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const panel = page.getByRole('dialog', { name: 'Victory progress' });
    const screenshot = async (name: string) => {
      if (process.env.WP158_SCREENSHOTS) {
        await page.screenshot({ path: `${process.env.WP158_SCREENSHOTS}/${name}-${size}.png` });
      }
    };
    await loadFixture(page, false, false);
    const trigger = page.getByRole('button', { name: 'Victory progress (F8), warning' });
    await expect(trigger.locator('.victory-dot')).toBeVisible();
    await screenshot('top-bar-warning');
    await trigger.click();
    await expect(panel).toBeVisible();
    const rows = panel.locator('tbody tr');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText('Greece');
    await expect(rows.nth(0)).toContainText('Techs 1 / 40');
    await expect(rows.nth(0)).toContainText('Policies 18 / 20');
    await expect(rows.nth(0)).toContainText('Industrial era: yes');
    await expect(rows.nth(0)).toContainText('Utopia: Athens 120 / 450, 9 turns');
    await expect(rows.nth(2)).toContainText('Eliminated on turn 80');
    await expect(panel.getByText('1 civilization not yet met')).toBeVisible();
    await expect(panel.getByText(/Rome/)).toHaveCount(0);
    await screenshot('progress-unmet');
    await page.keyboard.press('F8');
    await expect(panel).toBeHidden();

    await loadFixture(page, true, true);
    await page.keyboard.press('F8');
    await expect(rows).toHaveCount(4);
    const unmet = rows.nth(2);
    await expect(unmet.getByRole('rowheader')).toHaveText('Unmet civilization');
    const cells = unmet.getByRole('cell');
    await expect(cells.nth(0)).toHaveText('?');
    await expect(cells.nth(1)).toBeEmpty();
    await expect(cells.nth(2)).toContainText('Warning');
    await expect(cells.nth(2).getByText(/Done \(\?\)/)).toHaveCount(2);
    await expect(cells.nth(3)).toBeEmpty();
    await expect(panel.getByText(/not yet met/)).toHaveCount(0);
    await expect(panel.getByText('Decided: Korea, Science victory, turn 172')).toBeVisible();
    await screenshot('progress-continued');
    await panel.getByRole('button', { name: 'Close victory progress' }).click();
    await expect(panel).toBeHidden();
  });
}

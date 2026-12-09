import { expect, test } from '@playwright/test';

test('WP-031 ARCH-980: found a city, move a Scout and end the turn with fog', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  await expect(page.locator('[data-atlas-frame]').first()).toBeVisible();
  await page.getByText('Production · Colony').click();
  await page.getByRole('button', { name: 'Produce Warrior' }).click();
  await expect(page.getByRole('status')).toHaveText('Warrior: queued.');
  await page.getByText('Production · Colony').click();
  await page.getByText('Research', { exact: true }).click();
  await page.getByRole('button', { name: 'Research Pottery' }).click();
  await expect(page.getByRole('status')).toHaveText('Researching Pottery.');
  await page.getByText('Research', { exact: true }).click();
  await expect(page.getByRole('listitem')).toHaveText('Colony · Pop. 1');
  await page.getByRole('button', { name: /scout/i }).click();
  const fogged = page.locator('[data-fog="fogged"]');
  const before = await fogged.count();
  const destination = page.getByRole('button', { name: /^Move to tile / }).first();
  const tile = await destination.getAttribute('data-tile');
  await destination.click();
  await expect(page.getByRole('status')).toHaveText(`Unit moved to tile ${tile}.`);
  await expect(fogged).not.toHaveCount(before);
  expect(await page.locator('[data-fog="unexplored"]').count()).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'End Turn' }).click();
  await expect(page.getByText('Turn 2', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Browser 4X' })).toHaveCSS(
    'font-family',
    'Cinzel, serif',
  );
  await expect(page.getByRole('region', { name: 'World map' })).toHaveCSS(
    'background-color',
    'rgb(42, 58, 76)',
  );
  expect(
    await page.evaluate(async () => (await document.fonts.load('600 32px Cinzel')).length),
  ).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('playable-slice.png'), fullPage: true });
});

test('WP-031-AC1 WP-030-AC1 ARCH-980 UI-140 UI-980: play five AI rounds and recover a quicksave from IndexedDB', async ({
  page,
}, info) => {
  const errors: string[] = [];
  const workers: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('worker', (worker) => workers.push(worker.url()));
  await page.goto('/?seed=42');
  await page.getByText('Game menu', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Quickload' })).toBeDisabled();
  await expect(page.getByText('No saved games')).toBeVisible();
  const seed = page.getByLabel('New game seed');
  await seed.fill(' ');
  await page.getByRole('button', { name: 'New Game' }).click();
  await expect(page.getByRole('alert')).toHaveText('Enter a seed to start a new game.');
  const original = await page.locator('svg[aria-label^="Hex map"]').getAttribute('aria-label');
  await seed.fill('42');
  await page.getByRole('button', { name: 'New Game' }).click();
  await expect(page.locator('svg[aria-label^="Hex map"]')).toHaveAttribute('aria-label', original!);
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  for (let turn = 2; turn <= 6; turn++) {
    await page.getByRole('button', { name: 'End Turn' }).click();
    await expect(page.getByText(`Turn ${turn}`, { exact: true })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('New turn started.');
  }
  expect(workers.some((url) => url.includes('ai.worker'))).toBe(true);
  await page.getByRole('button', { name: 'Quicksave' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved Turn 6.');
  await page.reload();
  await expect(page.getByText('Turn 1', { exact: true })).toBeVisible();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await expect(page.getByText('Turn 6', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 6.');
  await expect(page.getByRole('listitem')).toContainText('Colony');
  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('five-turn-save-load.png'), fullPage: true });
});

test('WP-029-AC4 VIC-920 VIC-940: quicksave survives a wall-clock rollback', async ({ page }) => {
  await page.goto('/?seed=42');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quicksave' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved Turn 1.');
  await page.evaluate(() => {
    const now = Date.now();
    Date.now = () => now - 60_000;
  });
  await page.getByRole('button', { name: 'End Turn' }).click();
  await expect(page.getByText('Turn 2', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Quicksave' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved Turn 2.');
  await page.reload();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 2.');
});

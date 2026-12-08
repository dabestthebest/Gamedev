import { expect, test } from '@playwright/test';

test('WP-031 ARCH-980: found a city, move a Scout and end the turn with fog', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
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
  expect(errors).toEqual([]);
});

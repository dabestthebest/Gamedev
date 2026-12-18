import { expect, test } from '@playwright/test';

test('UI-950 VIC-910: starting a new game after Retire preserves the finished match', async ({
  page,
}) => {
  await page.goto('/?seed=wp-158-retire-autosave');
  const menu = page.locator('.match-menu');
  await menu.getByText('Game menu', { exact: true }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await menu.getByRole('button', { name: 'Retire game' }).click();
  await page.getByRole('button', { name: 'View end screen' }).click();
  const end = page.getByRole('region', { name: 'End screen' });
  await end.getByRole('button', { name: 'New game', exact: true }).click();
  await menu.getByLabel('New game seed').fill('wp-158-next-match');
  await menu.getByRole('button', { name: 'New Game', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('New game started.');
  await menu.getByText('Save browser', { exact: true }).click();
  await expect(menu.getByRole('button', { name: 'Load Autosave', exact: true })).toBeVisible();
  await menu.getByRole('button', { name: 'Load Autosave', exact: true }).click();
  await expect(end.getByRole('heading', { name: 'Defeat · Retired' })).toBeVisible();
});

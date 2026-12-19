import { expect, test } from '@playwright/test';

test('WP-121-AC3 UI-590: F3 opens Reports, filters units and jumps to the selected unit', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('game4x.settings.v1', JSON.stringify({ lessons: false })),
  );
  await page.goto('/?seed=42');
  await page.locator('.board-panel > svg').focus();
  await page.keyboard.press('F3');
  const reports = page.getByRole('dialog', { name: 'Reports' });
  await expect(reports).toBeVisible();
  await reports.getByRole('button', { name: 'Units', exact: true }).click();
  await reports.getByRole('checkbox', { name: 'Needs orders' }).check();
  await expect(reports.getByRole('button', { name: 'Upgrade all' })).toBeDisabled();
  await reports.getByRole('button', { name: 'Scout', exact: true }).click();
  await expect(reports).toHaveCount(0);
  await expect(page.locator('.roster').getByRole('button', { name: /scout/i })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Reports (F3)' }).click();
  for (const tab of ['Cities', 'Resources', 'Gold', 'Wonders', 'Deals'])
    await reports.getByRole('button', { name: tab, exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Reports (F3)' })).toBeFocused();
});

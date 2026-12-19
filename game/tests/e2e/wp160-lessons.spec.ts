import { expect, test } from '@playwright/test';

test('WP-160 UI-890: movement does not queue a second founding lesson', async ({ page }) => {
  await page.goto('/?seed=42');
  const lesson = page.getByRole('region', { name: 'Found your capital' });
  await expect(lesson).toBeVisible();
  await page
    .locator('.roster')
    .getByRole('button', { name: /settler/i })
    .click();
  await page
    .getByRole('button', { name: /^Move to tile / })
    .first()
    .press('Enter');
  await expect(page.getByRole('status')).toContainText('Unit moved to tile');
  await expect(lesson.getByLabel('2 queued lessons', { exact: true })).toBeVisible();
});

test('WP-160 UI-890: an unacknowledged starting lesson returns in a new match', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  const lesson = page.getByRole('region', { name: 'Found your capital' });
  await expect(lesson).toBeVisible();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByLabel('New game seed').fill('43');
  await page.getByRole('button', { name: 'New Game', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('New game started.');
  await expect(lesson).toBeVisible();
});

test('WP-160 UI-890: an unacknowledged starting lesson returns on reload', async ({ page }) => {
  await page.goto('/');
  const lesson = page.getByRole('region', { name: 'Found your capital' });
  await expect(lesson).toBeVisible();
  await page.reload();
  await expect(lesson).toBeVisible();
  await lesson.getByRole('button', { name: 'Got it' }).click();
  await page.reload();
  await expect(lesson).toBeHidden();
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
]) {
  test(`WP-160-AC1 AC2 UI-890: first lesson, highlight and persistent dismissal at ${viewport.width}`, async ({
    page,
  }, info) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const lesson = page.getByRole('region', { name: 'Found your capital' });
    await expect(lesson).toBeVisible();
    await expect(page.getByRole('button', { name: 'End Turn', exact: true })).toHaveCSS(
      'outline-width',
      '2px',
    );
    await page.screenshot({
      path: info.outputPath(`lessons-${viewport.width}x${viewport.height}.png`),
    });
    await lesson.getByRole('button', { name: 'Open in Civilopedia' }).click();
    const pedia = page.getByRole('dialog', { name: 'Civilopedia' });
    await expect(pedia.getByRole('article')).toBeVisible();
    await expect(lesson).toBeHidden();
    await page.reload();
    await expect(lesson).toBeHidden();
  });
}

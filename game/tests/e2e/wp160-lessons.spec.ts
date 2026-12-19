import { expect, test } from '@playwright/test';

test('WP-160 UI-790: unavailable lenses cannot be selected with shortcuts', async ({ page }) => {
  await page.goto('/');
  const lens = page.locator('.lens-bar select').first();
  await expect(lens).toHaveValue('0');
  for (const key of ['7', '8']) {
    await expect(lens.locator(`option[value="${key}"]`)).toBeDisabled();
    await page.keyboard.press(key);
    await expect(lens).toHaveValue('0');
  }
});

test('WP-160 UI-860: remapped Back cancels the force-end dialog', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('game4x.settings.v1', JSON.stringify({ keymap: { back: 'F10' } })),
  );
  await page.goto('/');
  await page.keyboard.press('Shift+Enter');
  const dialog = page.getByRole('dialog', { name: 'End the turn?' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('F10');
  await expect(dialog).toBeHidden();
});

test('WP-160 UI-860: Space activates the focused control with a unit selected', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: /settler.*MP/i }).click();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Options', exact: true }).press('Space');
  await expect(page.getByRole('dialog', { name: 'Options' })).toBeVisible();
});

test('WP-160 UI-860: Space skips the selected unit after clicking its roster button', async ({
  page,
}) => {
  await page.goto('/');
  const settler = page.locator('.roster').getByRole('button', { name: /settler/i });
  await settler.click();
  await expect(settler).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('status')).toHaveText('Unit order updated.');
});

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

  test(`WP-160 UI-760: force-end confirmation lists blockers at ${viewport.width}`, async ({
    page,
  }, info) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.keyboard.press('Shift+Enter');
    const dialog = page.getByRole('dialog', { name: 'End the turn?' });
    await expect(dialog.getByRole('list')).toContainText('Choose research');
    await expect(dialog.getByRole('list')).toContainText('Units need orders');
    await page.screenshot({
      path: info.outputPath(`force-end-${viewport.width}x${viewport.height}.png`),
    });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'End Turn', exact: true }).click({ button: 'right' });
    await expect(dialog).toBeVisible();
  });
}

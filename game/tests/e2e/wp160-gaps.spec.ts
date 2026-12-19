import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
]) {
  test(`WP-160 UI-220 UI-860 UI-870: keyboard cursor and hidden HUD at ${viewport.width}`, async ({
    page,
  }, info) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      localStorage.setItem('game4x.settings.v1', JSON.stringify({ lessons: false }));
    });
    await page.goto('/?seed=42');
    const board = page.locator('.board-panel > svg');
    await board.focus();
    await page.keyboard.press('Tab');
    const roster = page.locator('.roster');
    const selected = roster.locator('button[aria-pressed="true"]');
    await expect(selected).toHaveCount(1);
    const name = await selected.textContent();
    await page.keyboard.press('Tab');
    await expect(selected).not.toHaveText(name!);
    await page.keyboard.press('Shift+Tab');
    await expect(selected).toHaveText(name!);
    await page.screenshot({
      path: info.outputPath(`unit-actions-${viewport.width}x${viewport.height}.png`),
    });
    await page.keyboard.press('m');
    await expect(board).toBeFocused();
    await page.keyboard.press('Escape');
    await page.keyboard.press('k');
    const cursor = board.locator('[data-cursor="true"]');
    const initial = await cursor.getAttribute('data-tile');
    await page.keyboard.press('d');
    await expect(cursor).not.toHaveAttribute('data-tile', initial!);
    const destination = await cursor.getAttribute('data-tile');
    await expect(page.getByLabel('Tile preview')).toContainText(`Tile ${destination}`);
    await page.screenshot({
      path: info.outputPath(`tile-cursor-${viewport.width}x${viewport.height}.png`),
    });
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status')).toContainText('press Enter again');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status')).toHaveText(`Unit moved to tile ${destination}.`);
    await page.keyboard.press('Escape');
    await expect(cursor).toHaveCount(0);
    await page.keyboard.press('Shift+h');
    await expect(page.getByRole('heading', { name: 'Browser 4X' })).toBeHidden();
    await expect(board).toBeVisible();
    await expect(page.getByRole('button', { name: /Show interface/ })).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`hidden-hud-${viewport.width}x${viewport.height}.png`),
    });
    await page.getByRole('button', { name: /Show interface/ }).click();
    await expect(page.getByRole('heading', { name: 'Browser 4X' })).toBeVisible();
    await page.reload();
    await roster.getByRole('button', { name: /settler/i }).click();
    await page.keyboard.press('b');
    await page.keyboard.press(']');
    await page.keyboard.press('6');
    const city = page.getByRole('region', { name: 'City screen' });
    await expect(city.getByRole('button', { name: 'Loyalty' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await city.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath(`city-tab-${viewport.width}x${viewport.height}.png`),
    });
  });
}

test('WP-160 UI-860: city tab keys take precedence over lenses', async ({ page }) => {
  await page.goto('/?seed=42');
  await page
    .locator('.roster')
    .getByRole('button', { name: /settler/i })
    .click();
  await page.keyboard.press('b');
  await page.keyboard.press(']');
  const tabs = page.getByRole('navigation', { name: 'City tabs' });
  for (const [index, name] of [
    'Overview',
    'Production',
    'Citizens',
    'Buildings',
    'Religion',
    'Loyalty',
  ].entries()) {
    await page.keyboard.press(String(index + 1));
    await expect(tabs.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(page.locator('.lens-bar select').first()).toHaveValue('0');
  const board = page.locator('.board-panel > svg');
  await board.focus();
  await page.keyboard.press('Shift+Tab');
  const selected = page.locator('.roster button[aria-pressed="true"]');
  const skipped = await selected.textContent();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(selected).not.toHaveText(skipped!);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(selected).toHaveCount(0);
  await expect(tabs).toBeVisible();
});

test('WP-160 UI-280 UI-860: Delete asks before disbanding the selected unit', async ({ page }) => {
  await page.goto('/?seed=42');
  const warrior = page.locator('.roster').getByRole('button', { name: /warrior/i });
  await warrior.click();
  page.once('dialog', (confirmation) => confirmation.dismiss());
  await page.keyboard.press('Delete');
  await expect(warrior).toBeVisible();
  page.once('dialog', (confirmation) => confirmation.accept());
  await page.keyboard.press('Delete');
  await expect(warrior).toHaveCount(0);
});

test('WP-160 UI-870: right click cancels a cursor move preview', async ({ page }) => {
  await page.goto('/?seed=42');
  await page
    .locator('.roster')
    .getByRole('button', { name: /settler/i })
    .click();
  await page.keyboard.press('k');
  await page.keyboard.press('d');
  const cursor = page.locator('[data-cursor="true"]');
  const tile = await cursor.getAttribute('data-tile');
  await page.keyboard.press('Enter');
  const status = page.getByRole('status');
  await expect(status).toHaveText(`Move to tile ${tile}: press Enter again to confirm.`);
  await cursor.click({ button: 'right' });
  await expect(status).toHaveText('Move cancelled.');
  await expect(cursor).toHaveCount(0);
});

test('WP-160 UI-250 UI-860: Tab can leave the map after cycling selections', async ({ page }) => {
  await page.goto('/?seed=42');
  const board = page.locator('.board-panel > svg');
  await board.focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('.roster button[aria-pressed="true"]')).toHaveText(/Settler/);
  await page.keyboard.press('Shift+Tab');
  await expect(board).not.toBeFocused();
  await expect(page.locator('.roster button[aria-pressed="true"]')).toHaveText(/Settler/);
  await board.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('.roster button[aria-pressed="true"]')).toHaveText(/Scout/);
  await page.keyboard.press('Tab');
  await expect(board).not.toBeFocused();
  await expect(page.locator('.roster button[aria-pressed="true"]')).toHaveText(/Scout/);
});

test('WP-160 UI-870: cursor does not intercept city controls', async ({ page }) => {
  await page.goto('/?seed=42');
  await page
    .locator('.roster')
    .getByRole('button', { name: /settler/i })
    .click();
  await page.keyboard.press('b');
  await page.keyboard.press(']');
  await page.keyboard.press('k');
  const tabs = page.getByRole('navigation', { name: 'City tabs' });
  const production = tabs.getByRole('button', { name: 'Production' });
  await production.press('Enter');
  await expect(production).toHaveAttribute('aria-pressed', 'true');
  const loyalty = tabs.getByRole('button', { name: 'Loyalty' });
  await loyalty.press('Space');
  await expect(loyalty).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-cursor="true"]')).toHaveCount(1);
});

test('WP-160 UI-870: Escape cancels the cursor after clicking Grid', async ({ page }) => {
  await page.goto('/?seed=42');
  const settler = page.locator('.roster').getByRole('button', { name: /settler/i });
  await settler.click();
  await page.keyboard.press('k');
  await page.keyboard.press('d');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('press Enter again');
  const grid = page.getByRole('button', { name: /Grid \(G\)/i });
  await grid.click();
  await expect(grid).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-cursor="true"]')).toHaveCount(0);
  await expect(settler).toHaveAttribute('aria-pressed', 'true');
});

test('WP-160 UI-870: right click disarms tile purchase while the cursor is active', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await page
    .locator('.roster')
    .getByRole('button', { name: /settler/i })
    .click();
  await page.keyboard.press('b');
  await page.keyboard.press(']');
  await page.keyboard.press('k');
  const purchase = page.getByRole('button', { name: 'Purchase tiles' });
  await purchase.click();
  await expect(purchase).toHaveAttribute('aria-pressed', 'true');
  const cursor = page.locator('[data-cursor="true"]');
  await cursor.locator('polygon').first().click({ button: 'right' });
  await expect(cursor).toHaveCount(0);
  await expect(purchase).toHaveAttribute('aria-pressed', 'false');
});

test('WP-160 UI-860: a rebound selection key works from the roster and a map tile', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('game4x.settings.v1', JSON.stringify({ keymap: { cycleSelection: 'j' } }));
  });
  await page.goto('/?seed=42');
  const roster = page.locator('.roster');
  const settler = roster.getByRole('button', { name: /settler/i });
  await settler.click();
  await expect(settler).toBeFocused();
  await page.keyboard.press('j');
  await expect(roster.getByRole('button', { name: /warrior/i })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const tile = page.locator('.board-panel > svg [data-tile][tabindex]').first();
  await tile.focus();
  await expect(tile).toBeFocused();
  await page.keyboard.press('j');
  await expect(roster.getByRole('button', { name: /scout/i })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

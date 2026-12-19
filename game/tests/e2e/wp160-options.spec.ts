import { expect, test } from '@playwright/test';

test('WP-160 UI-920: edge scrolling only moves the map when enabled', async ({ page }) => {
  await page.goto('/');
  const map = page.locator('svg[aria-label^="Hex map"]');
  await map.hover({ position: { x: 180, y: 80 } });
  await page.mouse.wheel(0, -400);
  const bounds = (await map.boundingBox())!;
  await expect(map).not.toHaveAttribute('viewBox', /^0 0 /);
  const zoomed = await map.getAttribute('viewBox');
  const y = bounds.y + 80;
  await page.mouse.move(bounds.x + 8, y);
  await expect(map).toHaveAttribute('viewBox', zoomed!);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  const options = page.getByRole('dialog', { name: 'Options' });
  await options.getByLabel('Edge scroll').check();
  await page.keyboard.press('Escape');
  await expect(options).toBeHidden();
  await map.hover({ position: { x: 90, y: 40 } });
  await map.hover({ position: { x: 8, y: 40 } });
  await expect(map).not.toHaveAttribute('viewBox', zoomed!);
});

test('WP-160 UI-980: cancelling F6 preserves the active turn', async ({ page }) => {
  await page.goto('/?seed=42');
  await page.keyboard.press('F5');
  await expect(page.getByRole('status')).toHaveText('Saved Turn 1.');
  await page.getByRole('button', { name: 'End Turn', exact: true }).click();
  const turn = page.getByText('Turn 2', { exact: true });
  await expect(turn).toBeVisible();
  const confirmation = page.waitForEvent('dialog').then(async (dialog) => {
    expect(dialog.message()).toContain('Unsaved progress');
    await dialog.dismiss();
  });
  await Promise.all([confirmation, page.keyboard.press('F6')]);
  await expect(turn).toBeVisible();
});

test('WP-160 VIC-910: a five-turn interval autosaves at the start of Turn 6', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'game4x.settings.v1',
      JSON.stringify({ autosaveInterval: 5, confirmForceEnd: false, lessons: false }),
    );
  });
  await page.goto('/?seed=42');
  const savedTurns = () =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('game4x');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise<number[]>((resolve, reject) => {
          const request = db.transaction('saves').objectStore('saves').getAll();
          request.onsuccess = () =>
            resolve(
              request.result.filter(({ kind }) => kind === 'auto').map(({ meta }) => meta.turn),
            );
          request.onerror = () => reject(request.error);
        });
      } finally {
        db.close();
      }
    });
  for (let turn = 2; turn <= 6; turn++) {
    await page.getByRole('button', { name: 'End Turn', exact: true }).click();
    await expect(page.locator('[data-ui-id="endTurn"], button.end')).toBeEnabled();
    await expect(page.getByText(`Turn ${turn}`, { exact: true })).toBeVisible();
  }
  await expect.poll(savedTurns).toContain(6);
  expect(await savedTurns()).not.toContain(5);
});

test('WP-160 UI-920: binding conflicts include built-in shortcuts', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  const options = page.getByRole('dialog', { name: 'Options' });
  await options.getByRole('button', { name: 'Controls' }).click();
  const shortcut = options.getByLabel('Civilopedia', { exact: true });
  await shortcut.press('Enter');
  await expect(options.getByRole('status')).toContainText(/Already used by (End turn|Next turn)/);
  await expect(shortcut).toHaveValue('F9');
  await shortcut.press('1');
  await expect(options.getByRole('status')).toContainText('Already used by Lens 1');
  await expect(shortcut).toHaveValue('F9');
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
]) {
  test(`WP-160-AC1 AC3 UI-920 UI-930: keyboard settings, contrast and persistence at ${viewport.width}`, async ({
    page,
  }, info) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Options', exact: true }).click();
    const options = page.getByRole('dialog', { name: 'Options' });
    await options.getByRole('button', { name: 'Display' }).click();
    await options.getByLabel('Colour vision').selectOption('Tritanopia');
    await options.getByLabel('High contrast').check();
    await options.getByLabel('Reduce motion').check();
    await options.getByLabel('Text size').selectOption('Large');
    await expect(page.locator('html')).toHaveCSS('--info', '#cc79a7');
    await expect(page.locator('html')).toHaveAttribute('data-owner-emblems', 'true');
    await expect(page.locator('html')).toHaveCSS('font-size', '16px');
    await page.screenshot({
      path: info.outputPath(`options-${viewport.width}x${viewport.height}.png`),
    });
    await options.getByRole('button', { name: 'Controls' }).click();
    await options.getByLabel('Civilopedia', { exact: true }).press('F8');
    await expect(options.getByRole('status')).toContainText('Already used by Victory');
    await options.getByLabel('Civilopedia', { exact: true }).press('F10');
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-high-contrast', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-reduce-motion', 'true');
    await page.keyboard.press('F10');
    await expect(page.getByRole('dialog', { name: 'Civilopedia' })).toBeVisible();
  });
}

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

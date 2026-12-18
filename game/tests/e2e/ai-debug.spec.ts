import { expect, test } from '@playwright/test';

test('WP-153 WP-153-AC3 AI-950 AI-960: debug autoplay supplies selectable worker overlays', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await expect(page.getByRole('heading', { name: 'AI debug overlays' })).toHaveCount(0);
  await page.goto('/?seed=42&debug=1');
  const panel = page.getByRole('complementary', { name: 'AI debug overlays' });
  await expect(panel.getByText('Play a round to collect the first AI batch.')).toBeVisible();
  await panel.getByRole('button', { name: 'Autoplay 1 round' }).click();
  await expect(panel.getByText('Planned on turn 1')).toBeVisible();
  const civilization = panel.getByLabel('Civilization');
  await expect(civilization.getByRole('option', { name: 'Free Cities' })).toBeAttached();
  await civilization.selectOption({ label: 'Korea' });
  await expect(panel.locator('pre')).toContainText('"posture"');
  await panel.getByLabel('Layer').selectOption('influence');
  await expect(panel.getByText('Heat map', { exact: false })).toBeVisible();
  const diagnostics = await page.evaluate(() => {
    const { __game } = window as Window & {
      __game?: {
        errors: string[];
        getState: () => { civs: { isHuman: boolean }[] };
        getAI: () => unknown[];
      };
    };
    return {
      errors: __game?.errors,
      players: __game?.getState().civs.filter(({ isHuman }) => isHuman).length,
      batches: __game?.getAI().length,
    };
  });
  expect(diagnostics).toEqual({ errors: [], players: 1, batches: 4 });
});

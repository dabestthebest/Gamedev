import { expect, test } from '@playwright/test';

test('WP-156-AC5 ARCH-670 ARCH-680: Quicksave persists after a blocked IndexedDB upgrade', async ({
  context,
  page,
}) => {
  const oldTab = await context.newPage();
  await oldTab.route('**/legacy-save-tab', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Legacy game tab</title>' }),
  );
  await oldTab.goto('/legacy-save-tab');
  await oldTab.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('game4x', 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore('saves', { keyPath: 'id' });
        request.onsuccess = () => {
          request.result.onversionchange = () => {
            document.title = 'Upgrade requested';
          };
          resolve();
        };
        request.onerror = () => reject(request.error);
      }),
  );
  await page.goto('/?seed=42');
  await expect(oldTab).toHaveTitle('Upgrade requested');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quicksave', exact: true }).click();
  await oldTab.close();
  await expect(page.getByRole('status')).toHaveText('Saved Turn 1.');
  await page.reload();
  await page.getByText('Game menu', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Quickload', exact: true })).toBeEnabled();
});

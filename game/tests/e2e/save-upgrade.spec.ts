import { expect, test } from '@playwright/test';

test('WP-156-AC5 ARCH-670 ARCH-680: Quicksave persists after a blocked IndexedDB upgrade', async ({
  context,
  page,
}, info) => {
  await page.setViewportSize({ width: 1024, height: 600 });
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
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const status = document.querySelector('[role="status"]');
      if (status?.textContent !== 'Select a unit to start exploring.') return;
      status.setAttribute('data-initial-status', '');
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.goto('/?seed=42');
  await expect(oldTab).toHaveTitle('Upgrade requested');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quicksave', exact: true }).click();
  const status = page.getByRole('status');
  await expect(status).toContainText('Close other game tabs to finish updating saved games.');
  await expect(status).toBeInViewport();
  await expect(status).toHaveAttribute('data-initial-status', '');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  await expect(status).toContainText('City founded.');
  await expect(status).toContainText('Close other game tabs to finish updating saved games.');
  await expect(status).toBeInViewport();
  await page.screenshot({ path: info.outputPath('blocked-save-upgrade.png') });
  const endTurn = page.getByRole('button', { name: 'End Turn', exact: true });
  await endTurn.evaluate((button) => button.scrollIntoView({ block: 'end' }));
  await endTurn.click({ trial: true });
  const [notice, button] = await Promise.all([status.boundingBox(), endTurn.boundingBox()]);
  if (!notice || !button) throw new Error('Expected both the upgrade notice and End Turn');
  expect(
    notice.x < button.x + button.width &&
      notice.x + notice.width > button.x &&
      notice.y < button.y + button.height &&
      notice.y + notice.height > button.y,
    'the save upgrade notice must not cover End Turn',
  ).toBe(false);
  await oldTab.close();
  await expect(status).toHaveText('Saved Turn 1.');
  await page.reload();
  await page.getByText('Game menu', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Quickload', exact: true })).toBeEnabled();
});

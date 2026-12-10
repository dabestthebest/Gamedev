import { expect, test } from '@playwright/test';
import { pantheonSmokeSave } from '../support/pantheonSmokeSave.ts';

test('WP-121b-AC1 WP-121b-AC2 WP-121b-AC3 UI-530: an affordable untaken pantheon can be chosen or postponed', async ({
  page,
}, info) => {
  const { data, ...fixture } = await pantheonSmokeSave();
  await page.goto('/?seed=42');
  await page.evaluate(
    async ({ fixture, bytes }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('game4x', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('saves', 'readwrite');
        tx.objectStore('saves').put({ ...fixture, data: new Blob([new Uint8Array(bytes)]) });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    { fixture, bytes: Array.from(new Uint8Array(await data.arrayBuffer())) },
  );
  await page.reload();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  const open = page.getByRole('button', { name: 'Choose a pantheon' });
  const dialog = page.getByRole('dialog', { name: 'Choose a pantheon' });
  const found = dialog.getByRole('button', { name: 'Found pantheon' });
  await open.click();
  await expect(dialog.getByText('20.5 Faith available · 20 Faith to found')).toBeVisible();
  await expect(dialog.getByRole('radio')).toHaveCount(8);
  await expect(dialog.getByRole('radio', { name: /Divine Spark/ })).toHaveCount(0);
  await expect(found).toBeDisabled();
  await dialog.getByRole('button', { name: 'Not now' }).click();
  await expect(dialog).toHaveCount(0);
  await open.click();
  await dialog.getByRole('radio', { name: /Fertility Rites/ }).check();
  await expect(dialog.getByText(/Receive a Builder in the capital/)).toBeVisible();
  await expect(found).toBeEnabled();
  await dialog.screenshot({ path: info.outputPath('pantheon-picker.png') });
  await found.click();
  await expect(page.getByRole('status')).toHaveText('Pantheon founded.');
  await expect(open).toHaveCount(0);
});

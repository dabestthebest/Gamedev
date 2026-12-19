import { expect, test, type Page } from '@playwright/test';
import { createSave } from '#host/persistence/save.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from '#tests/support/makeState.ts';
import { promiseSmokeSave } from '#tests/support/promiseSmokeSave.ts';

async function loadReportsSave(page: Page, save: ReturnType<typeof promiseSmokeSave>) {
  const { data, ...record } = await save;
  await page.addInitScript(() =>
    localStorage.setItem('game4x.settings.v1', JSON.stringify({ lessons: false })),
  );
  await page.goto('/?seed=42');
  await page.evaluate(
    ({ record, bytes }) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('game4x');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('saves', 'readwrite');
          tx.objectStore('saves').put({ ...record, data: new Blob([new Uint8Array(bytes)]) });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    { record, bytes: Array.from(new Uint8Array(await data.arrayBuffer())) },
  );
  await page.reload();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Loaded Turn' })).toBeVisible();
}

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

test('WP-121-AC3 UI-590: Upgrade all never exceeds the displayed quote', async ({ page }) => {
  const { state, ctx, tiles, units } = makeState(['gAgBgC'], {
    rules: loadRuleset(),
    units: { A: { owner: 0, type: 'unit.line_infantry' }, B: { owner: 0, type: 'unit.catapult' } },
  });
  state.tech.civs[0] = {
    known: ['tech.machinery', 'tech.metallurgy', 'tech.replaceable_parts'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  state.meta.strategicSlotsPerSource = 1;
  state.civs[0]!.gold = 30000;
  state.units[units.A!]!.xp = 10;
  for (const key of ['A', 'B', 'C']) state.map.tiles[tiles[key]!]!.owner = 0;
  Object.assign(state.map.tiles[tiles.C!]!, { resource: 'res.niter', improvement: 'imp.mine' });
  initialVisibility(state, ctx);
  await loadReportsSave(
    page,
    createSave(
      state,
      {
        name: 'Upgrade quote',
        gameId: 'upgrade-quote',
        buildId: 'test',
        playSeconds: 0,
      },
      'quick',
    ),
  );
  await page.getByRole('button', { name: 'Reports (F3)' }).click();
  const reports = page.getByRole('dialog', { name: 'Reports' });
  await reports.getByRole('button', { name: 'Units', exact: true }).click();
  await reports.getByRole('button', { name: 'Upgrade all' }).click();
  await expect(reports.getByRole('group', { name: 'Confirm upgrades' })).toContainText(
    'Upgrade 2 units',
  );
  await reports.getByRole('button', { name: 'Confirm upgrades' }).click();
  await expect(reports.getByRole('status')).toContainText('Upgraded 1 of 2 units.');
  await expect(reports.getByRole('button', { name: 'Catapult', exact: true })).toBeVisible();
  await expect(reports.getByRole('button', { name: 'Infantry', exact: true })).toBeVisible();
});

test('WP-121-AC3 UI-590: Deals names the promise maker instead of the asker', async ({ page }) => {
  await loadReportsSave(page, promiseSmokeSave());
  await page.getByRole('button', { name: 'Reports (F3)' }).click();
  const reports = page.getByRole('dialog', { name: 'Reports' });
  await reports.getByRole('button', { name: 'Deals', exact: true }).click();
  await expect(reports.getByRole('row').filter({ hasText: 'Do not settle near us' })).toContainText(
    'You:',
  );
});

test('WP-121-AC3 UI-590: Wonders identifies Machu Picchu’s mountain placement', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: 'Reports (F3)' }).click();
  const reports = page.getByRole('dialog', { name: 'Reports' });
  await reports.getByRole('button', { name: 'Wonders', exact: true }).click();
  await expect(
    reports.getByRole('row').filter({ hasText: 'Machu Picchu' }).getByRole('cell').nth(3),
  ).toHaveText('Mountain');
});

test('WP-121-AC3 UI-590: the Reports shortcut closes the open dialog', async ({ page }) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: 'Reports (F3)' }).focus();
  await page.keyboard.press('F3');
  await expect(page.getByRole('dialog', { name: 'Reports' })).toBeVisible();
  await page.keyboard.press('F3');
  await expect(page.getByRole('dialog', { name: 'Reports' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reports (F3)' })).toBeFocused();
});

import { expect, test, type Page } from '@playwright/test';
import { captureSmokeSave } from '../support/captureSmokeSave.ts';
import { cityStateSmokeSave } from '../support/cityStateSmokeSave.ts';
import { combatSmokeSave } from '../support/combatSmokeSave.ts';
import { dedicationSmokeSave } from '../support/dedicationSmokeSave.ts';
import { diplomacySmokeSave } from '../support/diplomacySmokeSave.ts';
import { eraDashboardSmokeSave } from '../support/eraDashboardSmokeSave.ts';
import { freeCitySmokeSave } from '../support/freeCitySmokeSave.ts';
import {
  greatPeopleActivationSmokeSave,
  greatPeopleSmokeSave,
} from '../support/greatPeopleSmokeSave.ts';
import { layoutSmokeSave } from '../support/layoutSmokeSave.ts';
import { lessonContactSave } from '../support/lessonContactSave.ts';
import { missionarySmokeSave } from '../support/missionarySmokeSave.ts';
import { noticeJumpSmokeSave } from '../support/noticeJumpSmokeSave.ts';
import { policySmokeSave } from '../support/policySmokeSave.ts';
import { promiseSmokeSave } from '../support/promiseSmokeSave.ts';
import { proposalSmokeSave } from '../support/proposalSmokeSave.ts';
import { religionSmokeSave } from '../support/religionSmokeSave.ts';
import { tradeRouteSmokeSave } from '../support/tradeRouteSmokeSave.ts';
import { explorerSmokeSave, villageSmokeSave } from '../support/villageSmokeSave.ts';
import { wonderSmokeSave } from '../support/wonderSmokeSave.ts';

test('WP-121a-AC1 WP-121a-AC2 WP-121a-AC3 UI-570: a loaded Heroic Age requires two dedication choices', async ({
  page,
}, info) => {
  const { data, ...fixture } = await dedicationSmokeSave();
  await page.goto('/?seed=42');
  await page.evaluate(
    async ({ fixture, bytes }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('game4x');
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
  const dialog = page.getByRole('dialog', { name: 'Choose 2 dedications' });
  const confirm = dialog.getByRole('button', { name: 'Confirm' });
  await expect(dialog.getByRole('checkbox')).toHaveCount(4);
  await expect(dialog.getByText('Last era: 6 specialty districts, +6 era score')).toBeVisible();
  await expect(dialog.locator('strong').filter({ hasText: /Builders \+1 movement/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('checkbox', { name: 'Monumentality' }).check();
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('checkbox', { name: 'Free Inquiry' }).check();
  await expect(dialog.getByRole('checkbox', { name: 'To Arms!' })).toBeDisabled();
  await page.screenshot({ path: info.outputPath('heroic-dedication-picker.png') });
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Dedication chosen.');
});

test('WP-074a-AC3 WP-069-AC6 DIST-960 AI-350: a suggested layout is a ghost until explicitly accepted', async ({
  page,
}, info) => {
  const { data, ...fixture } = await layoutSmokeSave();
  await page.goto('/?seed=42');
  await page.evaluate(
    async ({ fixture, bytes }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('game4x');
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
  const menu = page.getByText('Game menu', { exact: true });
  await menu.click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await menu.click();
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  const map = page.getByRole('region', { name: 'World map' });
  const panel = page.getByRole('region', { name: 'City layout suggestions' });
  const ghost = map.locator('title').filter({ hasText: 'Suggested pin: Campus' });
  const pin = map.locator('title').filter({ hasText: /^Pin: Campus$/ });
  const tileFor = (marker: typeof ghost) => marker.locator('xpath=ancestor::*[@data-tile][1]');
  await page.getByRole('combobox', { name: 'Map lens', exact: true }).selectOption('2');
  await page.getByRole('combobox', { name: 'District', exact: true }).selectOption('dist.campus');
  await panel.getByRole('button', { name: 'Suggest layout' }).click();
  await expect(panel.getByText(/Campus · tile/)).toBeVisible();
  await expect(ghost).toHaveCount(1);
  await expect(pin).toHaveCount(0);
  const markedTile = map.locator(`[data-tile="${await tileFor(ghost).getAttribute('data-tile')}"]`);
  await page.screenshot({ path: info.outputPath('layout-ghost.png'), fullPage: true });
  await markedTile.locator(':scope > polygon').first().click();
  await expect(map.getByLabel('Tile preview')).toContainText('Pin: Campus');
  await expect(page.getByRole('region', { name: 'City screen' })).toBeVisible();
  await expect(ghost).toHaveCount(1);
  await page.screenshot({ path: info.outputPath('suggested-pin-preview.png'), fullPage: true });
  await panel.getByRole('button', { name: 'Suggest layout' }).focus();
  await page.keyboard.press('Escape');
  await expect(ghost).toHaveCount(0);
  await expect(pin).toHaveCount(0);
  await expect(map.getByLabel('Tile preview')).not.toContainText('Pin: Campus');
  await expect(map.getByLabel('Tile preview')).toContainText('Adjacency: 0.5');
  await expect(markedTile.locator('.lens-overlay text').filter({ hasText: /▦/ })).toHaveCount(1);
  await panel.getByRole('button', { name: 'Suggest layout' }).click();
  await expect(ghost).toHaveCount(1);
  await map.getByRole('button', { name: 'Select units on tile 8' }).press('Enter');
  await expect(page.getByRole('button', { name: /warrior/i })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(panel).toHaveCount(0);
  await expect(ghost).toHaveCount(0);
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  await panel.getByRole('button', { name: 'Suggest layout' }).click();
  const suggestedTile = await tileFor(ghost).getAttribute('data-tile');
  await panel.getByRole('button', { name: 'Accept all' }).click();
  await expect(ghost).toHaveCount(0);
  await expect(tileFor(pin)).toHaveAttribute('data-tile', suggestedTile!);
  await page.getByRole('button', { name: 'Close city' }).click();
  await expect(markedTile.locator('.lens-overlay text').filter({ hasText: /▦/ })).toHaveCount(1);
  await expect(markedTile.locator('title').filter({ hasText: /^Campus$/ })).toHaveCount(1);
  await page.screenshot({ path: info.outputPath('layout-accepted.png'), fullPage: true });
});

async function openPolicySmokeSave(page: Page, mode?: 'humanism') {
  const { data, ...fixture } = await policySmokeSave(mode);
  await page.goto('/?seed=42');
  await page.evaluate(
    async ({ fixture, bytes }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('game4x');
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
  await page.getByText('Social policies', { exact: true }).click();
}

test('WP-067a-AC2 UI-520: policy adoption waits for confirmation', async ({ page }, info) => {
  await openPolicySmokeSave(page);
  const tradition = page.getByRole('button', { name: 'Tradition', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Adopt Tradition?' });
  await tradition.click();
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await expect(dialog.getByText('Policies are permanent.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('confirm-policy.png') });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(tradition).toBeEnabled();
  await tradition.click();
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('status')).toHaveText('Adopted Tradition.');
  await expect(page.getByRole('button', { name: 'Liberty', exact: true })).toBeDisabled();
});

test('WP-067-AC2 UI-510 TECH-120: research queue appends, drops dependents, and clears to the current tech', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  await page.getByText('Research', { exact: true }).click();
  await page.getByText('Research tree', { exact: true }).click();
  await page.getByRole('button', { name: 'Plan Currency', exact: true }).click();
  const queue = page.getByText(/^Queue: Sailing/);
  await expect(queue).toHaveText('Queue: Sailing, Astrology, Pottery, Writing, Currency');
  await page
    .getByRole('button', { name: 'Plan Archery', exact: true })
    .click({ modifiers: ['Shift'] });
  await expect(queue).toHaveText(
    'Queue: Sailing, Astrology, Pottery, Writing, Currency, Animal Husbandry, Archery',
  );
  await page.getByRole('button', { name: 'Plan Writing', exact: true }).click({ button: 'right' });
  await expect(queue).toHaveText('Queue: Sailing, Astrology, Pottery, Animal Husbandry, Archery');
  await queue.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('research-queue-edited.png') });
  await page.getByRole('button', { name: 'Clear queue', exact: true }).click();
  await expect(queue).toHaveText('Queue: Sailing');
  await expect(page.getByRole('button', { name: 'Clear queue', exact: true })).toBeDisabled();
});

test('WP-067-AC2 UI-510 TECH-120: queue gestures work on the tech name', async ({ page }, info) => {
  await page.goto('/?seed=42');
  await page.getByText('Research', { exact: true }).click();
  await page.getByText('Research tree', { exact: true }).click();
  await page.getByRole('button', { name: 'Plan Currency', exact: true }).click();
  const queue = page.getByText(/^Queue: Sailing/);
  await page
    .locator('strong')
    .getByText('Archery', { exact: true })
    .click({ modifiers: ['Shift'] });
  await expect(queue).toHaveText(
    'Queue: Sailing, Astrology, Pottery, Writing, Currency, Animal Husbandry, Archery',
  );
  await page.locator('strong').getByText('Writing', { exact: true }).click({ button: 'right' });
  await expect(queue).toHaveText('Queue: Sailing, Astrology, Pottery, Animal Husbandry, Archery');
  await queue.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('tech-name-gestures.png') });
});

test('WP-068a-AC2 UI-850: clicking a technology tooltip does not change the queue', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await page.getByText('Research', { exact: true }).click();
  await page.getByText('Research tree', { exact: true }).click();
  const screen = page.getByRole('dialog', { name: 'Technology' });
  const writing = screen.locator('[data-tech="tech.writing"]');
  await writing.getByRole('button', { name: 'Writing', exact: true }).hover();
  await writing.getByRole('tooltip').getByText('Unlocked by:', { exact: false }).click();
  await expect(screen.getByText('Queue: Empty')).toBeVisible();
});

test('WP-068a-AC2 UI-840: Escape dismisses a tooltip inside the active dialog first', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await page.getByText('Research', { exact: true }).click();
  await page.getByText('Research tree', { exact: true }).click();
  const technologies = page.getByRole('dialog', { name: 'Technology' });
  await technologies.getByRole('button', { name: 'Writing', exact: true }).hover();
  await expect(technologies.getByRole('tooltip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(technologies).toBeVisible();
  await expect(technologies.getByRole('tooltip')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(technologies).toBeHidden();
  await page.getByRole('button', { name: 'Social policies' }).click();
  const policies = page.getByRole('dialog', { name: 'Policy trees' });
  await policies.getByRole('button', { name: 'Monarchy', exact: true }).hover();
  await expect(policies.getByRole('tooltip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(policies).toBeVisible();
  await expect(policies.getByRole('tooltip')).toHaveCount(0);
});

test('WP-068a-AC2 UI-850: technology and policy tooltips show their direct prerequisites', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await page.getByText('Research', { exact: true }).click();
  await page.getByText('Research tree', { exact: true }).click();
  const technologies = page.getByRole('dialog', { name: 'Technology' });
  await technologies.getByRole('button', { name: 'Writing', exact: true }).hover();
  await expect(technologies.getByRole('tooltip').getByText(/^Unlocked by:/)).toHaveText(
    'Unlocked by: Pottery, Astrology',
  );
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Social policies' }).click();
  const policies = page.getByRole('dialog', { name: 'Policy trees' });
  await policies.getByRole('button', { name: 'Monarchy', exact: true }).hover();
  await expect(policies.getByRole('tooltip').getByText(/^Unlocked by:/)).toHaveText(
    'Unlocked by: Legalism',
  );
});

test('WP-067-AC1 UI-500 UI-510: search the full technology grid and open an unlock', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  await page.getByText('Research', { exact: true }).click();
  await page.getByText('Research tree', { exact: true }).click();
  const screen = page.getByRole('dialog', { name: 'Technology' });
  const sailing = screen.locator('[data-tech="tech.sailing"]');
  const astrology = screen.locator('[data-tech="tech.astrology"]');
  const writing = screen.locator('[data-tech="tech.writing"]');
  const future = screen.locator('[data-tech="tech.future_tech"]');
  const [first, below, next, last] = await Promise.all(
    [sailing, astrology, writing, future].map((card) => card.boundingBox()),
  );
  expect(first).toMatchObject({ width: 180, height: 72 });
  expect(below!.y - first!.y).toBe(96);
  expect(next!.x - first!.x).toBe(220);
  expect(last!.x - first!.x).toBe(13 * 220);
  await expect(screen.locator('svg line').first()).toBeAttached();
  const search = screen.getByRole('searchbox', { name: 'Search technologies' });
  await search.fill('WRITING');
  await expect(writing).toHaveAttribute('data-match', 'true');
  await search.fill('cAmPuS');
  await expect(writing).toHaveAttribute('data-match', 'true');
  await expect(sailing).toHaveAttribute('data-match', 'false');
  await page.screenshot({ path: info.outputPath('technology-search.png') });
  const campus = writing.getByRole('button', { name: 'Civilopedia: Campus', exact: true });
  await campus.click({ modifiers: ['Shift'] });
  const entry = page.getByRole('dialog', { name: 'Civilopedia' });
  await expect(entry.getByRole('heading', { name: 'Campus', exact: true })).toBeVisible();
  await expect(entry.getByText('Unlocked by: Writing')).toBeVisible();
  await page.screenshot({ path: info.outputPath('technology-unlock.png') });
  await entry.getByRole('button', { name: 'Back to technology' }).click();
  await expect(screen.getByText('Queue: Empty')).toBeVisible();
  await search.fill('Lighthouse');
  const shipbuilding = screen.locator('[data-tech="tech.shipbuilding"]');
  await expect(shipbuilding).toHaveAttribute('data-match', 'true');
  await shipbuilding.getByRole('button', { name: 'Civilopedia: Lighthouse' }).click({
    modifiers: ['Shift'],
  });
  await expect(entry.getByRole('heading', { name: 'Lighthouse', exact: true })).toBeVisible();
  await entry.getByRole('button', { name: 'Back to technology' }).click();
  await search.fill('no such unlock');
  await expect(screen.getByText('No matching technologies or unlocks.')).toBeVisible();
});

test('WP-067a-AC1 UI-520 POL-820: policy branches and culture victory progress stay in sync', async ({
  page,
}, info) => {
  await openPolicySmokeSave(page);
  const screen = page.getByRole('dialog', { name: 'Policy trees' });
  const tradition = screen.getByRole('region', { name: 'Tradition', exact: true });
  await expect(screen.getByRole('region')).toHaveCount(6);
  const [opener, a, b, c, d, finish] = await Promise.all(
    ['opener', 'A', 'B', 'C', 'D', 'finisher'].map((slot) =>
      tradition.locator(`[data-slot="${slot}"]`).boundingBox(),
    ),
  );
  expect(opener!.y).toBeLessThan(a!.y);
  expect(a!.x).toBe(c!.x);
  expect(b!.x).toBe(d!.x);
  expect(a!.x).toBeLessThan(b!.x);
  expect(c!.y).toBeLessThan(finish!.y);
  const progress = screen.getByLabel('Culture victory progress');
  await expect(progress).toContainText('Policies 0 / 20');
  await expect(progress).toContainText('Utopia: Not started');
  await tradition.getByRole('button', { name: 'Tradition', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Adopt Tradition?' })
    .getByRole('button', { name: 'Confirm' })
    .click();
  await expect(progress).toContainText('Policies 1 / 20');
  await expect(tradition.locator('[data-slot="opener"]')).toContainText('Adopted');
  await page.screenshot({ path: info.outputPath('policy-grid.png') });
});

for (const failure of ['access', 'write'] as const) {
  test(`WP-067a-AC4 UI-520: policy adoption survives denied storage ${failure}`, async ({
    page,
  }) => {
    await openPolicySmokeSave(page);
    await page.evaluate((failure) => {
      function deny() {
        throw new DOMException('Storage access denied', 'SecurityError');
      }
      if (failure === 'access') Object.defineProperty(window, 'localStorage', { get: deny });
      else Storage.prototype.setItem = deny;
    }, failure);

    await page.getByRole('button', { name: 'Tradition', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Adopt Tradition?' });
    await expect(dialog).toBeVisible();
    if (failure === 'write')
      await dialog.getByRole('checkbox', { name: "Don't ask again" }).check();
    await dialog.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByRole('status')).toHaveText('Adopted Tradition.');
  });
}

test('WP-062 WP-116 POL-300 GP-110: Humanism can be adopted but Warrior Code remains deferred', async ({
  page,
}, info) => {
  await openPolicySmokeSave(page, 'humanism');
  const humanism = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: 'Humanism', exact: true }),
  });
  const warriorCode = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: 'Warrior Code', exact: true }),
  });
  await expect(warriorCode.getByRole('button')).toBeDisabled();
  await expect(warriorCode).toContainText('deferred-to-WP-017');
  await expect(page.getByRole('button', { name: 'Scientific Revolution' })).toBeVisible();
  await warriorCode.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('deferred-policies.png') });
  await expect(humanism.getByRole('button')).toBeEnabled();
  await humanism.getByRole('button').click();
  await page
    .getByRole('dialog', { name: 'Adopt Humanism?' })
    .getByRole('button', { name: 'Confirm' })
    .click();
  await expect(page.getByRole('status')).toHaveText('Adopted Humanism.');
  await expect(humanism).toContainText('Adopted');
  await page.screenshot({ path: info.outputPath('humanism-adopted.png') });
  await page.getByRole('button', { name: 'Close policies' }).click();
  await page.getByRole('button', { name: 'End Turn' }).click();
  await expect(page.getByText('Turn 2', { exact: true })).toBeVisible();
  const quicksave = page.getByRole('button', { name: 'Quicksave' });
  if (!(await quicksave.isVisible())) await page.getByText('Game menu', { exact: true }).click();
  await quicksave.click();
  await expect(page.getByRole('status')).toHaveText('Saved Turn 2.');
  const points = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('game4x');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const { data } = await new Promise<{ data: Blob }>((resolve, reject) => {
        const request = db.transaction('saves').objectStore('saves').get('quick');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const json = await new Response(
        data.stream().pipeThrough(new DecompressionStream('gzip')),
      ).json();
      return json.state.greatPeople.points[0]['gp.great_scientist'];
    } finally {
      db.close();
    }
  });
  expect(points).toBe(12);
});

async function loadQuickFixture(page: Page, save: ReturnType<typeof villageSmokeSave>) {
  const { data, ...fixture } = await save;
  await page.goto('/?seed=42');
  await page.evaluate(
    async ({ fixture, bytes }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('game4x');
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
}

test('WP-121h-AC1 WP-121h-AC2 UI-570 ERA-720: inspect era status and jump only to explored moments', async ({
  page,
}, info) => {
  await loadQuickFixture(page, eraDashboardSmokeSave());
  const board = page.locator('svg[aria-label^="Hex map"]');
  const initial = await board.getAttribute('viewBox');
  await board.hover();
  await page.mouse.wheel(0, -200);
  await expect(board).not.toHaveAttribute('viewBox', initial!);
  const zoomed = await board.getAttribute('viewBox');
  await page
    .getByRole('button', { name: /Era dashboard.*24 \/ 23.*Projected Golden Age.*6 turns left/ })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Ancient Era' });
  await expect(dialog.getByText('Classical Era begins on turn 41.')).toBeVisible();
  await expect(dialog.getByText('Era score breakdown: 24')).toBeVisible();
  await dialog.getByText('Threshold breakdown', { exact: true }).click();
  await expect(dialog.getByText('Golden at: 23')).toBeVisible();
  await page.screenshot({ path: info.outputPath('era-dashboard.png') });
  await dialog.getByText('Threshold breakdown', { exact: true }).click();
  await dialog.getByText('Timeline', { exact: true }).click();
  await expect(dialog.getByText(/Barbarian camp destroyed/).last()).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Barbarian camp destroyed/ })).toHaveCount(0);
  await expect(dialog.getByText(/World's first to find a natural wonder/)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('era-timeline.png') });
  await dialog.getByRole('button', { name: /Turn 30: Tribal village explored/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(board).not.toHaveAttribute('viewBox', zoomed!);
});

test('WP-121h-AC1 UI-570 ERA-110: the era time limit is the latest start, not the countdown trigger', async ({
  page,
}, info) => {
  await loadQuickFixture(page, eraDashboardSmokeSave(false, true));
  await page.getByRole('button', { name: /^Era dashboard/ }).click();
  const era = page.getByRole('dialog', { name: 'Ancient Era' });
  await expect(era.getByText(/the new era begins by turn 61/i)).toBeVisible();
  await era.screenshot({ path: info.outputPath('era-forecast.png') });
});

test('WP-121h-AC3 UI-570: review the era transition before choosing a dedication', async ({
  page,
}, info) => {
  await loadQuickFixture(page, eraDashboardSmokeSave(true));
  const dialog = page.getByRole('dialog', { name: 'Choose a dedication' });
  await expect(dialog.getByText('Entering the Classical Era')).toBeVisible();
  await expect(dialog.getByText('Your score 24: Dark below 11, Golden at 23.')).toBeVisible();
  await expect(dialog.getByText(/Golden Age · Loyalty pressure 150%/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('era-transition.png') });
  await dialog.getByRole('checkbox', { name: 'Free Inquiry' }).check();
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

test('WP-121e-AC1 WP-121e-AC2 WP-121e-AC3 UI-540: pass, recruit and patronize offered Great People', async ({
  page,
}, info) => {
  await loadQuickFixture(page, greatPeopleSmokeSave());
  await page.getByText('Great People', { exact: true }).click();
  const euclid = page.getByRole('region', { name: 'Euclid', exact: true });
  const hypatia = page.getByRole('region', { name: 'Hypatia', exact: true });
  await euclid.getByRole('button', { name: 'Pass', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Passed on Euclid.');
  await expect(euclid.getByRole('button', { name: 'Pass', exact: true })).toBeDisabled();
  await euclid.getByRole('button', { name: 'Recruit', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Euclid recruited.');
  await expect(euclid).toHaveCount(0);
  await expect(hypatia.getByRole('button', { name: 'Patronize: 455 Gold' })).toBeEnabled();
  await expect(hypatia.getByRole('button', { name: 'Patronize: 310 Faith' })).toBeEnabled();
  await hypatia.screenshot({ path: info.outputPath('great-person-actions.png') });
  await hypatia.getByRole('button', { name: 'Patronize: 455 Gold' }).click();
  await expect(page.getByRole('status')).toHaveText('Hypatia patronized.');
  await expect(hypatia).toHaveCount(0);
  const prophet = page.getByRole('region', { name: 'Confucius', exact: true });
  await prophet.getByRole('button', { name: 'Patronize: 260 Faith' }).click();
  await expect(page.getByRole('status')).toHaveText('Confucius patronized.');
  await expect(prophet).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Found a religion', exact: true })).toBeVisible();
});

test('WP-121i-AC1 WP-121i-AC2 WP-121i-AC3 UI-540: inspect Great People forecasts, quotes and recruited history', async ({
  page,
}, info) => {
  await loadQuickFixture(page, greatPeopleSmokeSave());
  await page.getByText('Great People', { exact: true }).click();
  const euclid = page.getByRole('region', { name: 'Euclid', exact: true });
  await expect(euclid.getByText('Classical · Anywhere')).toBeVisible();
  await expect(
    euclid.getByText('Eligible for automatic recruitment at turn end unless you pass.'),
  ).toBeVisible();
  await euclid.getByRole('button', { name: 'Pass', exact: true }).click();
  await expect(euclid.getByText(/Eligible for automatic recruitment/)).toHaveCount(0);
  await euclid.getByText('Cost and patronage breakdown', { exact: true }).click();
  await expect(euclid.getByText('Base (Classical): 25 points')).toBeVisible();
  await expect(euclid.getByText(/Gold: base 80 \+ 1 missing points × 15 = 95/)).toBeVisible();
  await euclid.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('great-people-offer.png') });
  await euclid.getByRole('button', { name: 'Recruit', exact: true }).click();
  await page.getByRole('button', { name: 'Recruited', exact: true }).click();
  const history = page.getByRole('region', { name: 'Recruited Great People' });
  await expect(history.getByRole('row', { name: 'Euclid You 1 Rome' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('great-people-history.png') });
});

test('WP-027a-AC1 WP-027a-AC2 WP-027a-AC3 UI-350: activate and retire Great People and explain a blocked site', async ({
  page,
}, info) => {
  await loadQuickFixture(page, greatPeopleActivationSmokeSave());
  const engineer = page.getByRole('button', { name: /Great Engineer/ });
  await engineer.click();
  const activate = page.getByRole('button', { name: 'Activate', exact: true });
  await expect(activate).toHaveAttribute('aria-disabled', 'true');
  await activate.focus();
  await expect(
    page.getByText('Move to a tile owned by one of your cities with a wonder under construction.'),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('activation-refusal.png') });
  const scientist = page.getByRole('button', { name: /Great Scientist/ });
  await scientist.click();
  await expect(activate).toBeEnabled();
  await page.screenshot({ path: info.outputPath('activation-action.png') });
  await activate.click();
  await expect(scientist).toHaveCount(0);
  const general = page.getByRole('button', { name: /Great General/ });
  await general.click();
  const retire = page.getByRole('button', { name: 'Retire', exact: true });
  await expect(retire).toBeEnabled();
  await retire.click();
  await expect(general).toHaveCount(0);
});

test('WP-028a-AC1 WP-028a-AC2 WP-028a-AC3 UI-470 DIST-770 DIST-775: queue a wonder and state the cost of moving its site', async ({
  page,
}, info) => {
  await loadQuickFixture(page, wonderSmokeSave());
  await page.getByText('Production · Rome', { exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Produce Pyramids (tile 1)', exact: true }),
  ).toBeEnabled();
  const move = page.getByRole('button', {
    name: 'Move Pyramids (tile 2) — lose 12 production',
    exact: true,
  });
  await expect(move).toBeEnabled();
  await move.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('wonder-site-move.png') });
  await move.click();
  await expect(
    page.getByRole('button', { name: 'Produce Pyramids (tile 2)', exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole('button', { name: 'Move Pyramids (tile 1) — lose 0 production', exact: true }),
  ).toBeEnabled();
  await page.screenshot({ path: info.outputPath('wonder-site-queued.png') });
});

test('WP-120c-AC1 WP-120c-AC2 UI-655: confirm the cost of breaking a settling promise', async ({
  page,
}, info) => {
  await loadQuickFixture(page, promiseSmokeSave());
  const settler = page.getByRole('button', { name: /^Settler/ });
  await settler.click();
  const found = page.getByRole('button', { name: 'Found City' });
  const warning = page.getByRole('dialog', { name: 'Break a promise?' });
  await found.click();
  await expect(warning).toContainText('This breaks your promise to Rome: Do not settle near us.');
  await expect(warning).toContainText('Grievance +40, attitude');
  await page.screenshot({ path: info.outputPath('settling-promise-warning.png') });
  await warning.getByRole('button', { name: 'Cancel' }).click();
  await expect(found).toBeFocused();
  await expect(settler).toBeVisible();
  await page.keyboard.press('b');
  await warning.getByRole('button', { name: 'Break the promise' }).click();
  await expect(settler).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('City founded.');
});

test('WP-120c-AC3 UI-655 UI-670: cancel and reopen a joint-war promise warning', async ({
  page,
}, info) => {
  await loadQuickFixture(page, promiseSmokeSave(true));
  const proposal = page.getByRole('dialog', { name: /Joint war from/ });
  const accept = proposal.getByRole('button', { name: 'Accept', exact: true });
  const warning = page.getByRole('dialog', { name: 'Break a promise?' });
  await accept.click();
  await expect(warning).toContainText('This breaks your promise to Rome');
  await page.screenshot({ path: info.outputPath('joint-war-promise-warning.png') });
  await page.keyboard.press('Escape');
  await expect(warning).toHaveCount(0);
  await expect(accept).toBeFocused();
  await accept.click();
  await warning.getByRole('button', { name: 'Break the promise' }).click();
  await expect(proposal).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Proposal accepted.');
});

test('WP-120a-AC1 WP-120a-AC2 WP-120a-AC3 UI-670: load, minimize and accept a proposal; show the envoy breakdown', async ({
  page,
}, info) => {
  await loadQuickFixture(page, proposalSmokeSave());
  const prompt = page.getByRole('dialog', { name: 'Gift from Korea' });
  await expect(prompt.getByText('15 gold', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('proposal-prompt.png') });
  await prompt.getByRole('button', { name: 'Later' }).click();
  const sticky = page.getByRole('button', { name: 'Proposal from Korea' });
  await expect(prompt).toHaveCount(0);
  await expect(sticky).toBeVisible();
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  const science = city.getByRole('button', { name: /^Science:/ });
  await science.scrollIntoViewIfNeeded();
  await science.evaluate((button) => button.focus({ preventScroll: true }));
  await expect(city.getByRole('tooltip').getByText('Geneva (1 envoys): +2')).toBeVisible();
  await page.screenshot({ path: info.outputPath('envoy-breakdown.png') });
  await sticky.click();
  await prompt.getByRole('button', { name: 'Accept' }).click();
  await expect(prompt).toHaveCount(0);
  await expect(sticky).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Proposal accepted.');
});

test('WP-120e-AC1 WP-120e-AC2 WP-120e-AC3 WP-120e-AC4 WP-120e-AC5 WP-120e-AC6 UI-620 UI-630 UI-640 UI-670: edit a counter-offer and submit only valid terms', async ({
  page,
}, info) => {
  await loadQuickFixture(page, proposalSmokeSave(100));
  const prompt = page.getByRole('dialog', { name: 'Gift from Korea' });
  await prompt.getByRole('button', { name: 'Counter-offer' }).click();
  await expect(prompt).toHaveCount(0);
  const diplomacy = page.getByRole('dialog', { name: 'Diplomacy', exact: true });
  const yourGold = diplomacy
    .getByRole('group', { name: 'You give' })
    .getByRole('spinbutton', { name: 'Gold', exact: true });
  const theirGold = diplomacy
    .getByRole('group', { name: 'Korea gives' })
    .getByRole('spinbutton', { name: 'Gold', exact: true });
  const propose = diplomacy.getByRole('button', { name: 'Propose', exact: true });
  await expect(diplomacy.getByText('Treasury: 100 gold')).toBeVisible();
  await expect(diplomacy.getByText('Treasury: 50 gold')).toBeVisible();
  await expect(theirGold).toHaveValue('15');
  await yourGold.fill('8');
  await expect(propose).toHaveAttribute('aria-disabled', 'true');
  await propose.focus();
  await expect(
    diplomacy.getByRole('tooltip').getByText('Gold cannot be exchanged for gold.'),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('counter-offer-invalid.png') });
  await theirGold.fill('0');
  await expect(propose).not.toHaveAttribute('aria-disabled', 'true');
  await propose.click();
  await expect(diplomacy.getByText('Korea: Proposal accepted.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('counter-offer-accepted.png') });
  await page.keyboard.press('Escape');
  await diplomacy.getByRole('button', { name: 'Close diplomacy' }).click();
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).focus();
  await page.keyboard.press('F1');
  await expect(diplomacy.getByRole('button', { name: 'Korea' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Diplomacy', exact: true })).toBeFocused();
});

test('WP-120f-AC1 WP-120f-AC2 WP-120f-AC3 UI-620 UI-630: inspect public relations and give treaty notice', async ({
  page,
}, info) => {
  await loadQuickFixture(page, diplomacySmokeSave());
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const diplomacy = page.getByRole('dialog', { name: 'Diplomacy', exact: true });
  const matrix = diplomacy.getByRole('table', { name: 'Public relationship matrix' });
  await expect(matrix.getByRole('columnheader', { name: 'Korea' })).toBeVisible();
  await expect(matrix.getByRole('columnheader', { name: 'Greece' })).toBeVisible();
  await expect(matrix.getByRole('cell', { name: 'Unknown', exact: true })).toHaveCount(2);
  await expect(diplomacy.getByText('Egypt')).toHaveCount(0);
  await expect(diplomacy.getByText('Status: Friendship')).toBeVisible();
  await page.screenshot({ path: info.outputPath('diplomacy-overview.png') });
  await diplomacy.getByRole('button', { name: 'Korea' }).click();
  await diplomacy.getByRole('button', { name: 'Ask for a promise' }).click();
  const promise = diplomacy.getByRole('button', { name: 'Do not settle near us' });
  await expect(promise).toHaveAttribute('aria-disabled', 'true');
  await promise.focus();
  await expect(diplomacy.getByRole('tooltip')).toContainText(
    'There has been no recent action that allows this promise request.',
  );
  await page.keyboard.press('Escape');
  await expect(diplomacy.getByRole('tooltip')).toHaveCount(0);
  const notice = diplomacy.getByRole('button', { name: 'Cancel friendship (ends on turn 80)' });
  await expect(
    diplomacy.getByRole('button', { name: /Cancel (defensive pact|alliance)/ }),
  ).toHaveCount(0);
  await notice.click();
  await expect(notice).toHaveAttribute('aria-disabled', 'true');
  await expect(diplomacy.getByText('Friendship: 10 turns left')).toBeVisible();
  await page.screenshot({ path: info.outputPath('diplomacy-treaty-notice.png') });
});

test('WP-120-AC1 WP-120-AC2 WP-120-AC3 WP-120-AC4 WP-120-AC5 WP-120-AC6 UI-630 UI-650 UI-655 UI-680: confirm a denouncement and preview war before dispatch', async ({
  page,
}, info) => {
  await loadQuickFixture(page, diplomacySmokeSave(true));
  await page.getByRole('button', { name: 'Diplomacy', exact: true }).click();
  const diplomacy = page.getByRole('dialog', { name: 'Diplomacy', exact: true });
  await diplomacy.getByRole('button', { name: 'Korea' }).click();
  const denounce = diplomacy.getByRole('button', { name: 'Denounce', exact: true });
  await denounce.click();
  const denunciation = page.getByRole('dialog', { name: 'Denounce Korea?' });
  await expect(denunciation.getByText(/Korea gains .* grievances/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('denounce-preview.png') });
  await page.keyboard.press('Escape');
  await expect(denounce).toBeFocused();
  await expect(diplomacy.getByText('Status: Peace')).toBeVisible();
  await denounce.click();
  await denunciation.getByRole('button', { name: 'Denounce' }).click();
  await expect(diplomacy.getByText('Status: Denunciation')).toBeVisible();

  const declare = diplomacy.getByRole('button', { name: 'Declare war', exact: true });
  await declare.click();
  const preview = page.getByRole('dialog', { name: 'Declare war on Korea?' });
  await expect(preview.getByText('Pericles: joins Korea')).toBeVisible();
  await expect(preview.getByText(/This breaks your promise to Korea/)).toBeVisible();
  await expect(preview.getByText('Egypt', { exact: false })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('war-preview.png') });
  const forecast = await preview.innerText();
  await preview.getByRole('button', { name: 'Cancel' }).click();
  await expect(declare).toBeFocused();
  await expect(diplomacy.getByText('Status: Denunciation')).toBeVisible();
  await declare.click();
  await expect(preview).toHaveText(forecast.replace(/\s+/g, ' '), { useInnerText: true });
  await preview.getByRole('button', { name: 'Declare war' }).click();

  const message = page.getByRole('dialog', { name: 'Leader message' });
  await expect(message.getByText(/You broke your promise/)).toBeVisible();
  await message.getByRole('button', { name: 'Dismiss' }).click();
  await expect(
    message.getByText(
      'The assembly has voted, and Athens goes to war. Our walls are strong, and our citizens are stronger.',
    ),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('leader-message.png') });
  await message.getByRole('button', { name: 'Open diplomacy' }).click();
  await expect(diplomacy.getByRole('heading', { name: 'Pericles (Greece)' })).toBeVisible();
  await expect(diplomacy.getByText('Agenda stance: neutral', { exact: true })).toBeVisible();
  await expect(diplomacy.getByRole('list', { name: 'Leader personality' })).toBeVisible();
  await expect(diplomacy.getByText('Status: War')).toBeVisible();
});

test('WP-153-AC5 CIV-970: show authored traits in setup and the leader Civilopedia entry', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Civilization', exact: true }).selectOption('civ.aztec');
  const card = page.getByRole('region', { name: 'Selected leader' });
  await expect(card.getByRole('list', { name: 'Leader personality' })).toContainText(
    'Aggression: High',
  );
  await card.getByRole('button', { name: 'Civilopedia: Montezuma' }).click();
  const entry = page.getByRole('dialog', { name: 'Civilopedia' });
  await expect(entry.getByRole('heading', { name: 'Montezuma' })).toBeVisible();
  await expect(entry.getByRole('list', { name: 'Leader personality' })).toContainText(
    'Science: Low',
  );
});

test('WP-121f-AC1 WP-121f-AC2 WP-121f-AC3 UI-560 CS-700: spend envoys and levy a met city-state military', async ({
  page,
}, info) => {
  await loadQuickFixture(page, cityStateSmokeSave());
  const open = page.getByRole('button', { name: /^City-states \(/ });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'City-states' });
  const geneva = dialog.getByRole('region', { name: 'Geneva' });
  await expect(dialog.getByText('Unspent envoys: 4')).toBeVisible();
  await expect(dialog.getByText(/^Next envoy in /)).toBeVisible();
  await expect(dialog.getByText('Brussels', { exact: false })).toHaveCount(0);
  const levy = geneva.getByRole('button', { name: /Levy military \(\d+ gold\)/ });
  await expect(levy).toHaveAttribute('aria-disabled', 'true');
  await geneva.getByRole('button', { name: 'Send one envoy' }).click();
  await expect(dialog.getByText('Unspent envoys: 3')).toBeVisible();
  await geneva.getByRole('button', { name: 'Send multiple envoys' }).click();
  const amount = geneva.getByRole('spinbutton', { name: 'Envoys to send' });
  const send = geneva.getByRole('button', { name: 'Send envoys' });
  await amount.fill('4');
  await expect(send).toHaveAttribute('aria-disabled', 'true');
  await amount.fill('2');
  await send.click();
  await expect(dialog.getByText('Unspent envoys: 1')).toBeVisible();
  await expect(geneva.getByText('Suzerain by 3')).toBeVisible();
  await expect(levy).not.toHaveAttribute('aria-disabled', 'true');
  await levy.click();
  await expect(geneva.getByText('Levy active: 12 turns left')).toBeVisible();
  await expect(levy).toHaveAttribute('aria-disabled', 'true');
  await dialog.getByRole('button', { name: 'Close city-states' }).focus();
  await page.mouse.move(0, 0);
  await expect(dialog.getByRole('tooltip')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('city-state-levy.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.getByRole('status')).toHaveText('Military levied from Geneva.');
});

test('WP-121l-AC1 WP-121l-AC2 WP-121l-AC3 UI-560: preview envoy tiers and see the unique bonus become active', async ({
  page,
}, info) => {
  await loadQuickFixture(page, cityStateSmokeSave(true));
  await page.getByRole('button', { name: /^City-states \(/ }).click();
  const dialog = page.getByRole('dialog', { name: 'City-states' });
  const geneva = dialog.getByRole('region', { name: 'Geneva' });
  await geneva.getByText('Envoy tiers and suzerain bonus').click();
  await expect(geneva.getByText('Current envoy bonus: +0 science per turn')).toBeVisible();
  await expect(
    geneva.getByText('3 envoys: +2 science in 1 city = +2 (Campus; locked)'),
  ).toBeVisible();
  await expect(geneva.getByText('Unique suzerain bonus (requires suzerainty)')).toBeVisible();
  await expect(dialog.getByText('Brussels', { exact: false })).toHaveCount(0);
  await geneva.getByRole('button', { name: 'Send multiple envoys' }).click();
  await geneva.getByRole('spinbutton', { name: 'Envoys to send' }).fill('3');
  await geneva.getByRole('button', { name: 'Send envoys' }).click();
  await expect(geneva.getByText('Current envoy bonus: +4 science per turn')).toBeVisible();
  await expect(
    geneva.getByText('6 envoys: +2 science in 1 city = +2 (Campus; next tier)'),
  ).toBeVisible();
  await expect(
    geneva.getByText('+10% science in all cities while at peace with all majors — active'),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('city-state-bonus-projections.png') });
});

test('WP-121 UI-700: jumping to Great People keeps the open disclosure open', async ({ page }) => {
  await loadQuickFixture(page, noticeJumpSmokeSave().save);
  const dashboard = page.locator('details').filter({
    has: page.locator('summary[data-ui-id="top.greatPeople"]'),
  });
  await dashboard.locator('summary[data-ui-id="top.greatPeople"]').click();
  await expect(dashboard).toHaveAttribute('open', '');
  await page.keyboard.press('F7');
  await page
    .getByRole('dialog', { name: 'Notification log' })
    .getByRole('button', { name: /Euclid.*recruited/ })
    .click();
  await expect(dashboard).toHaveAttribute('open', '');
});

test('WP-121 UI-700: a barbarian jump follows a still-visible unit', async ({ page }) => {
  const { save, current, original } = noticeJumpSmokeSave();
  await loadQuickFixture(page, save);
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  const board = page.locator('.board-panel > svg');
  await board.hover();
  await page.mouse.wheel(0, -600);
  await page.mouse.wheel(0, -600);
  const offset = (tile: number) =>
    board.evaluate((svg: SVGSVGElement, id) => {
      const group = svg.querySelector(`[data-tile="${id}"]`) as SVGGElement;
      const center = group.transform.baseVal.getItem(0).matrix.e;
      const view = svg.viewBox.baseVal;
      return Math.abs(center - (view.x + view.width / 2));
    }, tile);
  await page.keyboard.press('F7');
  await page
    .getByRole('dialog', { name: 'Notification log' })
    .getByRole('button', { name: 'Barbarians approaching' })
    .click();
  await expect(page.getByRole('dialog', { name: 'Notification log' })).toHaveCount(0);
  await expect.poll(() => offset(current)).toBeLessThan(1);
  expect(await offset(original)).toBeGreaterThan(1);
});

test('WP-121 UI-700: notice jumps move an active keyboard cursor without revealing a fogged unit', async ({
  page,
}) => {
  const { save, original } = noticeJumpSmokeSave(true);
  await loadQuickFixture(page, save);
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await page.getByRole('button', { name: /Tile cursor/ }).click();
  const cursor = page.locator('[data-cursor="true"]');
  await expect(cursor).not.toHaveAttribute('data-tile', String(original));
  await page.keyboard.press('F7');
  await page
    .getByRole('dialog', { name: 'Notification log' })
    .getByRole('button', { name: 'Barbarians approaching' })
    .click();
  await expect(cursor).toHaveAttribute('data-tile', String(original));
});

test('WP-121n UI-690: turning a category off removes its existing popup, log and summary', async ({
  page,
}) => {
  await loadQuickFixture(page, tradeRouteSmokeSave('growth'));
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 16.');
  const log = page.getByRole('dialog', { name: 'Notification log' });
  await page.keyboard.press('F7');
  await log.getByText('Notification levels', { exact: true }).click();
  await log.getByLabel('City growth').selectOption('popup');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'End Turn', exact: true }).click();
  const summary = page.getByRole('region', { name: 'Since your last turn' });
  await expect(summary.getByRole('button', { name: 'Rome grew to 2' })).toBeVisible();
  await page.keyboard.press('Escape');
  const stack = page.getByRole('region', { name: 'Notifications', exact: true });
  await expect(stack.getByRole('button', { name: '3 cities grew' })).toBeVisible();
  await page.keyboard.press('F7');
  const tileClaims = log.getByRole('button', { name: /^\d+ tiles claimed$/ });
  const tileCount = await tileClaims.innerText();
  await log.getByText('Notification levels', { exact: true }).click();
  await log.getByLabel('City growth').selectOption('off');
  await expect(log.getByRole('button', { name: '3 cities grew', exact: true })).toHaveCount(0);
  await expect(tileClaims).toHaveText(tileCount);
  await log.getByRole('button', { name: 'Since your last turn' }).click();
  await expect(summary.getByRole('button', { name: 'Rome grew to 2' })).toHaveCount(0);
  await expect(summary.getByRole('button', { name: 'Tile claimed', exact: true })).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(stack).toHaveCount(0);
});

test('WP-121g-AC1 WP-121g-AC2 UI-550: start a trade route, respect its lock and automate its Trader', async ({
  page,
}, info) => {
  await loadQuickFixture(page, tradeRouteSmokeSave());
  await page.getByRole('button', { name: 'Trade routes', exact: true }).click();
  const trade = page.getByRole('dialog', { name: 'Trade routes' });
  await expect(trade.getByText('Routes in use: 0 / 1')).toBeVisible();
  await trade.getByRole('button', { name: 'Choose route' }).click();
  const option = trade.getByRole('button', { name: 'Rome → Antium' });
  await option.hover();
  await expect(page.locator('svg title').filter({ hasText: 'Trade route preview' })).toHaveCount(5);
  await page.screenshot({ path: info.outputPath('trade-route-picker.png') });
  await option.click();
  const route = trade.getByRole('region', { name: 'Rome to Antium' });
  await expect(route.getByText('Locked: 10 turns')).toBeVisible();
  await expect(route.getByRole('button', { name: 'Change' })).toBeDisabled();
  await expect(route.getByRole('button', { name: 'Reassign' })).toBeDisabled();
  await route.getByRole('button', { name: 'Auto', exact: true }).click();
  await expect(route.getByRole('button', { name: 'Stop auto' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('trade-route-active.png') });
});

test('WP-121n UI-690: a growth toast waits for the stack after the summary and city screen', async ({
  page,
}) => {
  await loadQuickFixture(page, tradeRouteSmokeSave('growth'));
  await page.clock.install();
  await page.getByRole('button', { name: 'End Turn', exact: true }).click();
  const summary = page.getByRole('region', { name: 'Since your last turn' });
  const growth = summary.getByRole('button', { name: 'Rome grew to 2' });
  await expect(growth).toBeVisible();
  await page.clock.fastForward(5000);
  await growth.click();
  const city = page.getByRole('region', { name: 'City screen' });
  await expect(city.getByRole('heading', { name: '★ Rome', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(summary).toHaveCount(0);
  const stack = page.getByRole('region', { name: 'Notifications', exact: true });
  await expect(stack).toHaveCount(0);
  await page.clock.fastForward(5000);
  await city.getByRole('button', { name: 'Close city' }).click();
  await expect(city).toHaveCount(0);
  await expect(stack.getByRole('button', { name: '3 cities grew' })).toBeVisible();
  await page.clock.fastForward(4000);
  await expect(stack).toHaveCount(0);
});

test('WP-121n UI-690 UI-700: reading overflow notices clears one-slot toast overflow', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 460 });
  await loadQuickFixture(page, tradeRouteSmokeSave('growth-and-post'));
  await page.clock.install();
  await page.getByRole('button', { name: 'End Turn', exact: true }).click();
  const summary = page.getByRole('region', { name: 'Since your last turn' });
  await expect(summary.getByRole('button', { name: 'Rome grew to 2' })).toBeVisible();
  await expect(
    summary.getByRole('button', { name: 'Trading post established in Antium' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  const stack = page.getByRole('region', { name: 'Notifications', exact: true });
  const more = stack.getByRole('button', { name: '+2 more' });
  await page.clock.fastForward(5000);
  await expect(more).toBeVisible();
  await stack.screenshot({ path: info.outputPath('one-slot-overflow.png') });
  await more.click();
  const log = page.getByRole('dialog', { name: 'Notification log' });
  await expect(log.getByRole('button', { name: '3 cities grew' })).toBeVisible();
  await expect(
    log.getByRole('button', { name: 'Trading post established in Antium' }),
  ).toBeVisible();
  await log.screenshot({ path: info.outputPath('one-slot-overflow-log.png') });
  await page.keyboard.press('Escape');
  await page.clock.fastForward(4000);
  await expect(stack).toHaveCount(0);
});

test('WP-121n-AC1 WP-121n-AC2 WP-121n-AC3 UI-690 UI-700 UI-710: deliver merged growth, log route changes and reopen the turn summary', async ({
  page,
}, info) => {
  await loadQuickFixture(page, tradeRouteSmokeSave('growth'));
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 16.');
  await page.getByRole('button', { name: 'Trade routes', exact: true }).click();
  const trade = page.getByRole('dialog', { name: 'Trade routes' });
  await trade.getByRole('button', { name: 'Choose route' }).click();
  await trade.getByRole('button', { name: 'Rome → Antium' }).click();
  await expect(trade.getByRole('region', { name: 'Rome to Antium' })).toBeVisible();
  await page.keyboard.press('Escape');
  const stack = page.getByRole('region', { name: 'Notifications', exact: true });
  await expect(stack).toHaveCount(0);
  await page.keyboard.press('F7');
  const log = page.getByRole('dialog', { name: 'Notification log' });
  await expect(
    log.getByRole('button', { name: 'Trade route started: Rome to Antium' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  await page.clock.install();
  await page.getByRole('button', { name: 'End Turn', exact: true }).click();
  const summary = page.getByRole('region', { name: 'Since your last turn' });
  await expect(summary.getByRole('button', { name: 'Rome grew to 2' })).toBeVisible();
  await expect(summary.getByRole('button', { name: /Trade route started/ })).toHaveCount(0);
  await summary.screenshot({ path: info.outputPath('turn-summary.png') });
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1024, height: 600 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(summary.getByRole('button', { name: 'Rome grew to 2' })).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`notice-summary-${viewport.width}x${viewport.height}.png`),
    });
  }
  await page.keyboard.press('Escape');
  await expect(summary).toHaveCount(0);
  await expect(stack.getByRole('button', { name: '3 cities grew' })).toBeVisible();
  await stack.screenshot({ path: info.outputPath('notification-stack.png') });
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1024, height: 600 },
  ]) {
    await page.setViewportSize(viewport);
    await page.screenshot({
      path: info.outputPath(`notice-stack-${viewport.width}x${viewport.height}.png`),
    });
  }
  await page.clock.fastForward(4000);
  await expect(stack).toHaveCount(0);

  await page.keyboard.press('F7');
  await log
    .locator('ol > li')
    .filter({ has: page.getByRole('button', { name: '3 cities grew', exact: true }) })
    .getByText('Details', { exact: true })
    .click();
  await expect(log.getByRole('button', { name: 'Rome grew to 2' })).toBeVisible();
  await log.screenshot({ path: info.outputPath('notification-log.png') });
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1024, height: 600 },
  ]) {
    await page.setViewportSize(viewport);
    await page.screenshot({
      path: info.outputPath(`notice-log-${viewport.width}x${viewport.height}.png`),
    });
  }
  await log.getByRole('button', { name: 'Since your last turn' }).click();
  await summary.getByRole('button', { name: 'Rome grew to 2' }).click();
  await expect(
    page
      .getByRole('region', { name: 'City screen' })
      .getByRole('heading', { name: '★ Rome', exact: true }),
  ).toBeVisible();
});

test('WP-121n UI-700: trade route changes expose only their supported levels', async ({ page }) => {
  await loadQuickFixture(page, tradeRouteSmokeSave());
  await page.getByRole('button', { name: 'Notification log (F7)', exact: true }).click();
  const log = page.getByRole('dialog', { name: 'Notification log' });
  await log.getByText('Notification levels', { exact: true }).click();
  await expect(log.getByLabel('Trade route changes').getByRole('option')).toHaveText([
    'Default',
    'log',
    'off',
  ]);
});

test('WP-121k-AC1 WP-121k-AC2 WP-121k-AC3 UI-550: explain trade capacity, unavailable paths, and relay legs', async ({
  page,
}, info) => {
  const open = async (mode: 'range' | 'relay') => {
    await loadQuickFixture(page, tradeRouteSmokeSave(mode));
    await page.getByRole('button', { name: 'Trade routes', exact: true }).click();
    const trade = page.getByRole('dialog', { name: 'Trade routes' });
    await trade.getByRole('button', { name: 'Choose route' }).click();
    return trade;
  };
  let trade = await open('range');
  await trade.getByText('Trade capacity breakdown').click();
  await expect(trade.getByText('Base: +1')).toBeVisible();
  const refused = trade
    .getByRole('list', { name: 'Unavailable routes' })
    .locator('li')
    .filter({ hasText: 'Rome → Cumae' });
  await expect(refused.getByRole('button')).toBeDisabled();
  await expect(refused).toContainText(
    'Out of range: 22/20. A trading post in Antium would relay this route.',
  );
  await refused.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('trade-diagnostics-refusal.png') });
  trade = await open('relay');
  const route = trade.getByRole('button', { name: 'Rome → Cumae' });
  await route.hover();
  await expect(trade.getByText('Range per leg: 10/20 · 12/20')).toBeVisible();
  await expect(page.locator('svg title').filter({ hasText: 'Trade route relay' })).toHaveCount(1);
  await page.screenshot({ path: info.outputPath('trade-diagnostics-relay.png') });
  await route.click();
  await expect(
    trade.getByRole('region', { name: 'Rome to Cumae' }).getByText('Post in 10 turns'),
  ).toBeVisible();
});

test('WP-121n UI-700: the notification log groups three same-turn city growth events', async ({
  page,
}, info) => {
  await loadQuickFixture(page, tradeRouteSmokeSave('growth'));
  await page.getByRole('button', { name: 'End Turn', exact: true }).click();
  await page.keyboard.press('F7');
  const log = page.getByRole('dialog', { name: 'Notification log' });
  const rows = log
    .locator('ol > li')
    .filter({ has: page.getByRole('button', { name: '3 cities grew', exact: true }) });
  await expect(rows).toHaveCount(1);
  await expect(rows.getByRole('button', { name: '3 cities grew' })).toBeVisible();
  await rows.getByText('Details', { exact: true }).click();
  await expect(rows.locator('ul > li')).toHaveText([
    'Rome grew to 2',
    'Antium grew to 2',
    'Cumae grew to 2',
  ]);
  await log.screenshot({ path: info.outputPath('grouped-notification-log.png') });
});

test('WP-121g-AC3 UI-550 TRADE-420 TRADE-430: change a destination and reassign to a different home city', async ({
  page,
}, info) => {
  const start = async () => {
    await loadQuickFixture(page, tradeRouteSmokeSave('active'));
    await page.getByRole('button', { name: 'Trade routes', exact: true }).click();
    return page.getByRole('dialog', { name: 'Trade routes' });
  };
  let trade = await start();
  await trade.getByRole('button', { name: 'Change', exact: true }).click();
  const change = trade.getByRole('region', { name: 'Change route' });
  await expect(change.getByRole('button', { name: 'Antium → Cumae' })).toHaveCount(0);
  await change.getByRole('button', { name: 'Rome → Cumae' }).click();
  await expect(
    trade.getByRole('region', { name: 'Rome to Cumae' }).getByText('Locked: 10 turns'),
  ).toBeVisible();
  trade = await start();
  await trade.getByRole('button', { name: 'Reassign' }).click();
  const reassign = trade.getByRole('region', { name: 'Reassign Trader' });
  await expect(reassign.getByRole('button', { name: 'Rome → Cumae' })).toHaveCount(0);
  await reassign.getByRole('button', { name: 'Antium → Cumae' }).click();
  await expect(
    trade.getByRole('region', { name: 'Antium to Cumae' }).getByText('Locked: 10 turns'),
  ).toBeVisible();
  await expect(trade.getByRole('region', { name: 'Rome to Antium' })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('trade-route-reassigned.png') });
});

test('WP-121g-AC3 UI-550 TRADE-430: a refused reassignment leaves the Trader idle at its new home', async ({
  page,
}) => {
  await loadQuickFixture(page, tradeRouteSmokeSave('blocked'));
  await page.getByRole('button', { name: 'Trade routes', exact: true }).click();
  const trade = page.getByRole('dialog', { name: 'Trade routes' });
  await trade.getByRole('button', { name: 'Reassign' }).click();
  await trade.getByRole('button', { name: 'Antium → Cumae' }).click();
  await expect(trade.getByRole('status')).toContainText('No passable trade path');
  await expect(trade.getByText('Routes in use: 0 / 1')).toBeVisible();
  await expect(trade.getByText('Idle Trader — Antium')).toBeVisible();
});

test('WP-030a-AC1 WP-030a-AC2 WP-030a-AC3 UI-970 CITY-850: a captured city must be resolved before End Turn', async ({
  page,
}, info) => {
  await loadQuickFixture(page, captureSmokeSave(true));
  const prompt = page.getByRole('dialog', { name: 'Resolve the capture of Antium' });
  await expect(prompt.getByText('Population: 3')).toBeVisible();
  await expect(prompt.getByRole('button', { name: 'Keep' })).toBeFocused();
  await expect(prompt.getByRole('button', { name: 'Raze' })).toBeEnabled();
  await expect(prompt.getByRole('button', { name: 'Liberate' })).toBeDisabled();
  await page.screenshot({ path: info.outputPath('capture-choice.png') });
  await page.keyboard.press('Escape');
  await expect(prompt).toBeHidden();
  await expect(page.getByRole('button', { name: 'End Turn' })).toBeDisabled();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await expect(prompt).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(prompt).toBeHidden();
  await page.getByRole('button', { name: 'Resolve Antium' }).click();
  await prompt.getByRole('button', { name: 'Keep' }).click();
  await expect(prompt).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Antium kept.');
  await expect(page.getByRole('button', { name: 'End Turn' })).toBeEnabled();
});

test('WP-160 UI-760: force end refocuses capture before an overlapping village reward', async ({
  page,
}, info) => {
  await loadQuickFixture(page, captureSmokeSave(true, false, true));
  const capture = page.getByRole('dialog', { name: 'Resolve the capture of Antium' });
  await expect(capture).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(capture).toBeHidden();
  await page.keyboard.press('Shift+Enter');
  await expect(capture.getByRole('button', { name: 'Keep' })).toBeFocused();
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1024, height: 600 },
  ]) {
    await page.setViewportSize(viewport);
    await page.screenshot({
      path: info.outputPath(`overlap-${viewport.width}x${viewport.height}.png`),
    });
  }
  await capture.getByRole('button', { name: 'Keep' }).click();
  await expect(page.locator('dialog[data-ui-id="villageReward"]')).toBeVisible();
});

test('WP-030a UI-970: the capture prompt labels public loyalty information as an estimate', async ({
  page,
}) => {
  await loadQuickFixture(page, captureSmokeSave(true));
  const prompt = page.getByRole('dialog', { name: 'Resolve the capture of Antium' });
  await expect(prompt.getByText(/Loyalty change estimate from known cities/)).toBeVisible();
});

test('WP-030a UNIT-740 CITY-820: confirm a capture on a zero-HP city from the map', async ({
  page,
}, info) => {
  await loadQuickFixture(page, captureSmokeSave(false));
  await page.getByRole('button', { name: /warrior/i }).click();
  const target = page.getByRole('button', { name: /^Preview attack on tile / });
  await target.press('Enter');
  const preview = page.getByRole('region', { name: 'Capture preview' });
  await expect(preview.getByText('Antium has no hit points left.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('capture-preview.png') });
  await preview.getByRole('button', { name: 'Cancel capture' }).click();
  await expect(preview).toBeHidden();
  await target.press('Enter');
  await preview.getByRole('button', { name: 'Confirm capture' }).click();
  await expect(page.getByRole('dialog', { name: 'Resolve the capture of Antium' })).toBeVisible();
});

test('WP-160-AC2 UI-890 UI-775: capture guidance is shown inside the capture modal', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const key = 'game4x.settings.v1';
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ lessonsSeen: ['start'] }));
  });
  await loadQuickFixture(page, captureSmokeSave(false));
  await page.getByRole('button', { name: /warrior/i }).click();
  await page.getByRole('button', { name: /^Preview attack on tile / }).press('Enter');
  await page.getByRole('button', { name: 'Confirm capture' }).click();
  const capture = page.getByRole('dialog', { name: 'Resolve the capture of Antium' });
  const lesson = capture.getByRole('region', { name: 'Captured cities' });
  await expect(lesson).toBeVisible();
  await expect(capture).toHaveCSS('outline-width', '2px');
  await lesson.getByRole('button', { name: 'Open in Civilopedia' }).focus();
  await page.keyboard.press('Shift+Enter');
  await expect(capture.getByRole('button', { name: 'Keep' })).toBeFocused();
  await page.screenshot({ path: info.outputPath('capture-lesson.png') });
  await lesson.getByRole('button', { name: 'Got it' }).click();
  await expect(lesson).toBeHidden();
  await expect(capture).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(capture).toBeHidden();
  await page.keyboard.press('Shift+Enter');
  await expect(capture.getByRole('button', { name: 'Keep' })).toBeFocused();
});

test('WP-160-AC2 UI-890 UI-775: first contact waits for dismissal and queues city-state guidance', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const key = 'game4x.settings.v1';
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ lessonsSeen: ['start', 'movement', 'eras'] }));
  });
  await loadQuickFixture(page, lessonContactSave());
  await page.getByRole('button', { name: /scout.*MP/i }).click();
  const lesson = page.locator('[data-ui-id="lessonCard"]');
  await page.getByRole('button', { name: 'Move to tile 1', exact: true }).press('Enter');
  const message = page.getByRole('dialog', { name: 'Leader message' });
  await expect(message).toBeVisible();
  await expect(lesson).toBeHidden();
  await message.getByRole('button', { name: 'Dismiss' }).click();
  await expect(lesson).toContainText('Other civilizations');
  await page.getByRole('button', { name: 'Move to tile 2', exact: true }).press('Enter');
  await expect(lesson.locator('[aria-label="1 queued lessons"]')).toBeVisible();
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('game4x.settings.v1')!).lessonsSeen),
    )
    .toContain('diplomacy');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await page.getByRole('button', { name: /scout.*MP/i }).click();
  await page.getByRole('button', { name: 'Move to tile 1', exact: true }).press('Enter');
  await message.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByRole('region', { name: 'Other civilizations' })).toHaveCount(0);
});

test('WP-160 UI-720 UI-920: loaded advice refreshes and respects per-warning muting', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const key = 'game4x.settings.v1';
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ advisor: 'Important', lessons: false }));
  });
  await loadQuickFixture(page, captureSmokeSave(true, true));
  await page.getByRole('dialog', { name: 'Resolve the capture of Antium' }).press('Escape');
  const advisor = page.getByRole('region', { name: 'Advisor' });
  await expect(advisor).toContainText('Starves next turn');
  const warning = advisor.getByText('Starves next turn');
  await expect(warning).toBeVisible();
  while (await warning.isVisible())
    await advisor.getByRole('button', { name: 'Dismiss advice' }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.keyboard.press('F6');
  await page.getByRole('dialog', { name: 'Resolve the capture of Antium' }).press('Escape');
  await expect(advisor).toContainText('Starves next turn');
  await advisor.getByRole('button', { name: "Don't remind me again" }).click();
  await expect(advisor.getByText('Starves next turn')).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('game4x.settings.v1')!).advisorMuted),
    )
    .toContain('starvesNextTurn');
});

test('WP-160 UI-720: advisor warns about a visible lethal attack', async ({ page }, info) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'game4x.settings.v1',
      JSON.stringify({ advisor: 'Important', lessons: false }),
    ),
  );
  await loadQuickFixture(page, captureSmokeSave(false, false, false, true));
  const advisor = page.getByRole('region', { name: 'Advisor' });
  await expect(advisor).toContainText('Unit in danger');
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1024, height: 600 },
  ]) {
    await page.setViewportSize(viewport);
    await advisor.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath(`unit-danger-${viewport.width}x${viewport.height}.png`),
    });
  }
});

test('WP-113-AC7 UI-970: load, minimize and answer a Free City offer', async ({ page }, info) => {
  await loadQuickFixture(page, freeCitySmokeSave());
  const prompt = page.getByRole('dialog', { name: 'The Free City of Antium offers to join you' });
  await expect(prompt.getByText('Population: 1')).toBeVisible();
  await expect(prompt.getByRole('button', { name: /Loyalty change per turn/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('free-city-offer.png') });
  await page.keyboard.press('Escape');
  await expect(prompt).toHaveCount(0);
  await page.getByRole('button', { name: 'Answer Antium' }).click();
  await prompt.getByRole('button', { name: 'Accept' }).click();
  await expect(prompt).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Antium joined you.');
});

test('WP-121c-AC1 WP-121c-AC2 WP-121c-AC3 UI-530: the religion picker can postpone, found and enhance', async ({
  page,
}, info) => {
  await loadQuickFixture(page, religionSmokeSave());
  const open = page.getByRole('button', { name: 'Found a religion' });
  const dialog = page.getByRole('dialog', { name: 'Found a religion' });
  await open.click();
  const confirm = dialog.getByRole('button', { name: 'Found a religion' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('button', { name: 'Not now' }).click();
  await expect(dialog).toHaveCount(0);
  await open.click();
  await dialog
    .getByRole('combobox', { name: 'Religion', exact: true })
    .selectOption('religion.buddhism');
  await dialog.getByRole('combobox', { name: 'Holy City' }).selectOption({ index: 1 });
  await dialog.getByLabel('Custom name').fill('Lanterns');
  await dialog.getByRole('combobox', { name: 'Founder belief' }).selectOption('bel.tithe');
  await dialog.getByRole('combobox', { name: 'Follower belief' }).selectOption('bel.work_ethic');
  await dialog.getByLabel('Custom name').fill('Buddhism');
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Custom name').fill('Lanterns');
  await expect(confirm).toBeEnabled();
  await dialog.screenshot({ path: info.outputPath('religion-picker.png') });
  await confirm.click();
  await expect(page.getByRole('status')).toHaveText('Religion founded.');
  await expect(open).toHaveCount(0);
  await page.getByRole('button', { name: 'Enhance religion' }).click();
  const enhance = page.getByRole('dialog', { name: 'Enhance religion' });
  await enhance.getByRole('combobox', { name: 'Worship belief' }).selectOption('bel.wat');
  await enhance.getByRole('combobox', { name: 'Enhancer belief' }).selectOption('bel.scripture');
  await enhance.getByRole('button', { name: 'Enhance religion' }).click();
  await expect(page.getByRole('status')).toHaveText('Religion enhanced.');
});

test('WP-121j-AC1 WP-121j-AC2 UI-530: inspect Faith income, religions and purchase a Missionary', async ({
  page,
}, info) => {
  await loadQuickFixture(page, missionarySmokeSave());
  const open = page.getByRole('button', { name: /^Religion dashboard/ });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Religion dashboard' });
  await expect(dialog.getByText(/Faith: 500 · Per turn:/)).toBeVisible();
  await dialog.getByText('Faith income breakdown').click();
  await expect(dialog.getByText('Founder: You · Holy City: Rome')).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Islam' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Great Prophet race' })).toBeVisible();
  await dialog.screenshot({ path: info.outputPath('religion-dashboard.png') });
  const buy = dialog.getByRole('button', { name: /Buy Missionary in Rome · 120 Faith/ });
  await expect(buy).toBeEnabled();
  await buy.scrollIntoViewIfNeeded();
  await dialog.screenshot({ path: info.outputPath('religion-faith-purchase.png') });
  await buy.click();
  await expect(dialog.getByText(/Faith: 380 · Per turn:/)).toBeVisible();
  await expect(buy).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  await expect(page.getByRole('button', { name: /^Missionary / })).toHaveCount(2);
});

test('WP-121i-AC2 WP-121j-AC1 UI-530 UI-540: read live foreign city visibility in both dashboards', async ({
  page,
}, info) => {
  await loadQuickFixture(page, missionarySmokeSave(true));
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await page.getByRole('button', { name: /^Religion dashboard/ }).click();
  const religion = page.getByRole('dialog', { name: 'Religion dashboard' });
  await expect(religion.getByText(/Holy City: Mission Bay/)).toBeVisible();
  await expect(religion.getByText('Known cities following: 1')).toHaveCount(2);
  await religion.screenshot({ path: info.outputPath('visible-holy-city.png') });
  await page.keyboard.press('Escape');
  await page.getByText('Great People', { exact: true }).click();
  await page.getByRole('button', { name: 'Recruited', exact: true }).click();
  const history = page.getByRole('region', { name: 'Recruited Great People' });
  await expect(history.getByRole('row', { name: /Euclid.*Mission Bay/ })).toBeVisible();
  await history.screenshot({ path: info.outputPath('visible-recruitment-city.png') });
});

test('WP-121j-AC3 UI-530: open the existing founding picker from the Religion dashboard', async ({
  page,
}) => {
  await loadQuickFixture(page, religionSmokeSave());
  await page.getByRole('button', { name: /^Religion dashboard/ }).click();
  const dashboard = page.getByRole('dialog', { name: 'Religion dashboard' });
  await expect(dashboard.getByText('You: Fertility Rites')).toBeVisible();
  await dashboard.getByRole('button', { name: 'Found a religion' }).click();
  await expect(dashboard).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Found a religion' })).toBeVisible();
});

test('WP-121d-AC1 WP-121d-AC2 WP-121d-AC3 UI-655 REL-600 REL-660 REL-700: buy, spread and purge religion', async ({
  page,
}, info) => {
  await loadQuickFixture(page, missionarySmokeSave());
  await page.getByRole('button', { name: /^Missionary / }).click();
  const actions = page.getByRole('region', { name: 'Missionary actions' });
  await expect(actions.getByText(/Buddhism · Charges: 2 · Strength: 100%/)).toBeVisible();
  const spread = actions.getByRole('button', { name: 'Spread religion' });
  await spread.click();
  const targets = page.getByRole('dialog', { name: 'Spread religion' });
  await targets.screenshot({ path: info.outputPath('missionary-target.png') });
  await targets.getByRole('button', { name: 'Mission Bay' }).click();
  const warning = page.getByRole('dialog', { name: 'Break a promise?' });
  await expect(
    warning.getByText(/Stop converting our cities.*Grievance \+40, attitude -10 /i),
  ).toBeVisible();
  await warning.screenshot({ path: info.outputPath('missionary-promise.png') });
  await warning.getByRole('button', { name: 'Cancel' }).click();
  await expect(actions.getByText(/Charges: 2/)).toBeVisible();
  await spread.click();
  await targets.getByRole('button', { name: 'Mission Bay' }).click();
  await warning.getByRole('button', { name: 'Break the promise' }).click();
  await expect(page.getByRole('status')).toHaveText('Religion spread.');
  await expect(actions.getByText(/Charges: 1/)).toBeVisible();
  const message = page.getByRole('dialog', { name: 'Leader message' });
  await expect(
    message.getByText(
      'A promise is a law one sets for oneself. You have broken yours, and I have recorded it.',
    ),
  ).toBeVisible();
  await message.getByRole('button', { name: 'Dismiss' }).click();
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  await city.getByRole('button', { name: 'Religion', exact: true }).click();
  await expect(city.getByText('Majority: Buddhism')).toBeVisible();
  await city.getByRole('button', { name: /Launch Inquisition .* Faith/ }).click();
  await expect(page.getByRole('status')).toHaveText('Inquisition launched.');
  await expect(city.getByText('Inquisition cooldown: 10 turns')).toBeVisible();
  await expect(city.getByText('Inquisition immunity: 10 turns')).toBeVisible();
  await city.screenshot({ path: info.outputPath('city-inquisition.png') });
  await page.getByText('Production · Rome', { exact: true }).click();
  const buy = page.getByRole('button', { name: 'Buy Missionary with Faith' });
  await buy.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('missionary-purchase.png') });
  await buy.click();
  await expect(page.getByRole('status')).toHaveText('Missionary: purchased.');
  await expect(page.getByRole('button', { name: /^Missionary / })).toHaveCount(2);
});

test('WP-077-AC1 WP-077-AC2 UI-430 UI-440: show district cards and queue repairs', async ({
  page,
}, info) => {
  await loadQuickFixture(page, layoutSmokeSave('repairs'));
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  await city.getByRole('button', { name: 'Buildings' }).click();
  const cards = city.getByRole('article');
  await expect(cards.first()).toContainText('City Center');
  await expect(cards.nth(1)).toContainText(/Entertainment Complex.*Pillaged.*Arena.*pillaged/);
  await city.getByRole('button', { name: 'Repair all' }).click();
  await expect(page.getByRole('status')).toHaveText('Repairs queued.');
  await city.screenshot({ path: info.outputPath('district-repairs.png') });
});

test('WP-077 UI-440 review: Repair all prioritizes repairs already queued', async ({
  page,
}, info) => {
  await loadQuickFixture(page, layoutSmokeSave('queued-repairs'));
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  await page.getByText('Production · Rome').click();
  await expect(page.getByText(/^Queue: Warrior, Repair Entertainment Complex/)).toBeVisible();
  await city.getByRole('button', { name: 'Buildings' }).click();
  await city.getByRole('button', { name: 'Repair all' }).click();
  await expect(page.getByRole('status')).toHaveText('Repairs queued.');
  const queue = page.getByText(
    /^Queue: Repair Entertainment Complex \(tile \d+\), Repair Arena \(tile \d+\), Warrior$/,
  );
  await expect(queue).toBeVisible();
  await queue.screenshot({ path: info.outputPath('repair-priority.png') });
});

test('WP-160 UI-900: Show on map returns from the research and policy trees', async ({ page }) => {
  await page.goto('/?seed=42');
  for (const [opener, dialogName, entry] of [
    ['Research tree', 'Technology', 'Civilopedia: Granary'],
    ['Social policies', 'Policy trees', 'Monarchy'],
  ] as const) {
    if (opener === 'Research tree') await page.getByText('Research', { exact: true }).click();
    await page.getByRole('button', { name: opener, exact: true }).click();
    const tree = page.getByRole('dialog', { name: dialogName });
    const article = tree.getByRole('button', { name: entry, exact: true });
    if (opener === 'Research tree') await article.click();
    else {
      await article.scrollIntoViewIfNeeded();
      await page.keyboard.down('Shift');
      await article.click({ force: true });
      await page.keyboard.up('Shift');
    }
    const pedia = page.getByRole('dialog', { name: 'Civilopedia' });
    await pedia.getByRole('searchbox').fill('Settler');
    await pedia.getByRole('button', { name: 'Settler', exact: true }).click();
    await pedia.getByRole('button', { name: 'Show on map' }).click();
    await expect(pedia).toBeHidden();
    await expect(tree).toBeHidden();
  }
});

test('WP-160 UI-900: the city Civilopedia can locate an owned building', async ({ page }) => {
  await loadQuickFixture(page, layoutSmokeSave('repairs'));
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  await city.getByRole('button', { name: 'Buildings' }).click();
  await city.getByRole('button', { name: 'Arena', exact: true }).click({ modifiers: ['Shift'] });
  const pedia = page.getByRole('dialog', { name: 'Civilopedia' });
  await pedia.getByRole('button', { name: 'Show on map' }).click();
  await expect(pedia).toBeHidden();
});

test('WP-077a-AC1 WP-077a-AC2 WP-077a-AC3 WP-077a-AC4 WP-077a-AC6 UI-440 UI-480 UI-490: place a district on bought land and manage pins', async ({
  page,
}, info) => {
  await loadQuickFixture(page, layoutSmokeSave('placement'));
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  const map = page.getByRole('region', { name: 'World map' });
  const hex = (tile: number) => map.locator(`[data-tile="${tile}"]`);
  let release!: () => void;
  const holdWorker = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/layout.worker-*.js', async (route) => {
    await holdWorker;
    await route.continue();
  });
  const layout = page.getByRole('region', { name: 'City layout suggestions' });
  const suggest = layout.getByRole('button', { name: 'Suggest layout' });
  await suggest.click();
  try {
    await expect(suggest).toBeDisabled();
    await expect(layout.getByRole('progressbar', { name: 'Planning layout' })).toBeVisible();
    await layout.screenshot({ path: info.outputPath('layout-pending.png') });
  } finally {
    release();
  }
  await expect(suggest).toBeEnabled();
  await layout.getByRole('button', { name: 'Dismiss' }).click();
  const controls = map.getByRole('region', { name: 'City map controls' });
  await controls.getByRole('button', { name: 'Pin mode' }).click();
  await hex(4).press('Enter');
  await map
    .getByRole('group', { name: 'Choose pin for tile 4' })
    .screenshot({ path: info.outputPath('pin-wheel.png') });
  const wheel = map.getByRole('group', { name: 'Choose pin for tile 4' });
  const next = wheel.getByRole('button', { name: 'Next pin choices' });
  const previous = wheel.getByRole('button', { name: 'Previous pin choices' });
  const wonder = wheel.getByRole('button', { name: 'Estadio Do Maracana' });
  let pages = 0;
  while ((await next.isEnabled()) && !(await wonder.isVisible())) {
    await next.click();
    pages++;
  }
  await wonder.click({ trial: true });
  await wheel.screenshot({ path: info.outputPath('pin-wheel-wonders.png') });
  for (let index = 0; index < pages; index++) await previous.click();
  await map
    .getByRole('group', { name: 'Choose pin for tile 4' })
    .getByRole('button', { name: 'Campus', exact: true })
    .click();
  await expect(
    hex(4)
      .locator('title')
      .filter({ hasText: /^Pin: Campus$/ }),
  ).toHaveCount(1);
  await hex(4).locator(':scope > polygon').first().click({ button: 'right' });
  await expect(
    hex(4)
      .locator('title')
      .filter({ hasText: /^Pin: Campus$/ }),
  ).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(controls.getByRole('button', { name: 'Pin mode' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await controls.getByRole('button', { name: 'Purchase tiles' }).click();
  await expect(map.locator('title').filter({ hasText: /◉ 20/ }).first()).toBeAttached();
  await map.screenshot({ path: info.outputPath('tile-prices.png') });
  await controls.getByRole('combobox', { name: 'Place district' }).selectOption('dist.campus');
  await expect(hex(4)).toHaveAttribute('data-fog', 'visible');
  await expect(
    map
      .locator('title')
      .filter({ hasText: /Rainforest 0\.5/ })
      .first(),
  ).toBeAttached();
  await expect(map.locator('title').filter({ hasText: '★' })).toHaveCount(1);
  const buy = map
    .locator('title')
    .filter({ hasText: /^Buy 20 gold/ })
    .first();
  await expect(buy).toBeAttached();
  await map.screenshot({ path: info.outputPath('district-placement.png') });
  await buy.locator('xpath=ancestor::*[@data-tile][1]').press('Shift+Enter');
  const dialog = page.getByRole('dialog', { name: 'Confirm district placement' });
  await expect(dialog).toContainText(
    'Buy this tile for 20 gold and place Campus? Districts are permanent.',
  );
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('status')).toHaveText('District site placed.');
  const city = page.getByRole('region', { name: 'City screen' });
  await city.getByRole('button', { name: 'Buildings' }).click();
  const cards = city.getByRole('article');
  await expect(cards.first()).toContainText('City Center');
  await expect(cards.nth(1)).toContainText(/Campus.*Site.*locked cost/);
  await city.screenshot({ path: info.outputPath('district-buildings.png') });
  await page.getByText('Production · Rome').click();
  await expect(page.getByText(/^Queue: Warrior, Campus/)).toBeVisible();
});

test('WP-077 UI-430 review: a visible target enables Encampment strikes', async ({ page }) => {
  await loadQuickFixture(page, layoutSmokeSave('strike-ready'));
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  await city.getByRole('button', { name: 'Buildings' }).click();
  const strike = city.getByRole('button', { name: 'Strike', exact: true });
  await expect(strike).toBeEnabled();
  await strike.click();
  await page.getByRole('button', { name: 'Preview attack on tile 8' }).press('Enter');
  await expect(page.getByRole('status')).toHaveText('Encampment struck.');
});

test('WP-077 UI-430 review: the Strike refusal is available on keyboard focus', async ({
  page,
}, testInfo) => {
  await loadQuickFixture(page, layoutSmokeSave('strike-used'));
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Rome', exact: true }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  await city.getByRole('button', { name: 'Buildings' }).click();
  const strike = city.getByRole('button', { name: 'Strike', exact: true });
  await expect(strike).toHaveAttribute('aria-disabled', 'true');
  await strike.scrollIntoViewIfNeeded();
  await strike.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(strike).toBeFocused();
  await expect(strike).toHaveAccessibleDescription('Combat Strike Used');
  await expect(city.getByRole('tooltip', { name: 'Combat Strike Used' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('strike-refusal.png') });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
});

test('WP-070-AC6 AI-400: default End Turn automation opens the village reward even on refusal', async ({
  page,
}, info) => {
  await loadQuickFixture(page, explorerSmokeSave(true));
  const modal = page.getByRole('dialog', { name: 'Tribal village rewards' });
  await expect(modal).toBeHidden();
  await page.getByRole('button', { name: 'End Turn' }).click();
  await expect(modal).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('ERR_TURN_BLOCKED');
  await page.screenshot({ path: info.outputPath('automation-refusal.png') });
});

test('WP-070-AC3 AI-410: an explorer without a frontier goes to sleep and notifies the player', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await loadQuickFixture(page, explorerSmokeSave(false));
  await page.getByRole('button', { name: 'End Turn' }).click();
  const status = page.getByRole('status');
  await expect(status).toContainText('Explorer has no frontier left.');
  await status.scrollIntoViewIfNeeded();
  await expect(status).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath('explorer-sleep.png'), fullPage: true });
});

test('WP-076-AC5 UI-970: restore, minimize, reopen and choose the pending village reward', async ({
  page,
}, info) => {
  await loadQuickFixture(page, villageSmokeSave());
  const modal = page.getByRole('dialog', { name: 'Tribal village rewards' });
  await expect(modal).toBeVisible();
  await expect(modal.getByText('+50 gold')).toBeVisible();
  await expect(modal.getByText('+15 culture')).toBeVisible();
  await expect(modal.getByText('Excluded last reward: Warrior training.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('village-reward-open.png') });
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  const blocker = page.getByRole('button', { name: 'Choose a tribal village reward' });
  await expect(blocker).toBeFocused();
  await expect(page.getByRole('button', { name: 'End Turn' })).toBeDisabled();
  await page.screenshot({ path: info.outputPath('village-reward-minimized.png') });
  await blocker.press('Enter');
  await expect(modal).toBeVisible();
  await page.keyboard.press('2');
  await expect(modal).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Village reward chosen: Ancient carvings.');
  await expect(page.getByRole('button', { name: 'End Turn' })).toBeEnabled();
});

test('WP-031-AC1 ARCH-980: resolve combat, play ten AI rounds and restore Turn 11', async ({
  page,
}, info) => {
  const errors: string[] = [];
  const workers: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('worker', (worker) => workers.push(worker.url()));
  await page.goto('/?seed=42');
  await page.getByText('Game menu', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Quickload' })).toBeDisabled();
  const { data, ...fixture } = await combatSmokeSave();
  await page.evaluate(
    async ({ fixture, bytes }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('game4x');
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
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  await page.getByRole('button', { name: /warrior/i }).click();
  const attack = page.getByRole('button', { name: /^Preview attack on tile / });
  await expect(attack).toHaveCount(1);
  await attack.press('Enter');
  await expect(page.getByRole('region', { name: 'Combat preview' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('combat-preview.png'), fullPage: true });
  await page.getByRole('button', { name: 'Confirm attack' }).click();
  await expect(page.getByRole('status')).toHaveText('Attack resolved.');
  await expect(attack).toHaveCount(0);
  for (let turn = 2; turn <= 11; turn++) {
    await page.getByRole('button', { name: 'End Turn' }).click();
    await expect(page.getByText(`Turn ${turn}`, { exact: true })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('New turn started.');
  }
  expect(workers.some((url) => url.includes('ai.worker'))).toBe(true);
  await page.getByRole('button', { name: 'Quicksave' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved Turn 11.');
  await page.reload();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await expect(page.getByText('Turn 11', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 11.');
  await expect(page.getByRole('button', { name: 'Rome' })).toBeVisible();
  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('ten-turn-combat-save-load.png'), fullPage: true });
});

test('WP-026-AC4 UI-090 review: Escape opens the menu before any control receives focus', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await expect(page.locator('body')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Quicksave' })).toBeVisible({ timeout: 1500 });
});

async function openWalledCombatSave(page: Page) {
  const { data, ...fixture } = await combatSmokeSave(true);
  await page.goto('/?seed=42');
  await page.evaluate(
    async ({ fixture, bytes }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('game4x');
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
  const menu = page.getByText('Game menu', { exact: true });
  await menu.click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await menu.click();
}

test('WP-026-AC4 UI-090 review: closing a city with Escape drops its strike preview', async ({
  page,
}) => {
  await openWalledCombatSave(page);
  const city = page.getByRole('button', { name: 'Rome' });
  await city.click();
  await page.getByRole('button', { name: /^City strike on tile/ }).click();
  const preview = page.getByRole('region', { name: 'Combat preview' });
  await expect(preview).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'City screen' })).toHaveCount(0);
  await city.click();
  await expect(preview).toHaveCount(0, { timeout: 1500 });
});

test('WP-026-AC4 ARCH-870 review: right-click previews the city strike instead of the selected Warrior attack', async ({
  page,
}) => {
  await openWalledCombatSave(page);
  await page.getByRole('button', { name: /warrior/i }).click();
  const tile = page.getByRole('button', { name: /^Preview attack on tile/ });
  await expect(tile).toHaveCount(1);
  await page.getByRole('button', { name: 'Rome' }).click();
  await tile.locator('polygon').click({ button: 'right', timeout: 2500 });
  await expect(
    page.getByRole('region', { name: 'Combat preview' }).getByText(/retaliation 0$/),
  ).toBeVisible({ timeout: 1500 });
});

test('WP-068-AC3 UI-840 review: Escape dismisses a hover tooltip without closing the city', async ({
  page,
}) => {
  await openWalledCombatSave(page);
  await page.getByRole('button', { name: 'Rome' }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  const food = city.getByRole('button', { name: /^Food:/ });
  await food.dispatchEvent('mouseenter', { clientX: 800, clientY: 300 });
  const tooltip = city.getByRole('tooltip');
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(city).toBeVisible();
  await expect(tooltip).toHaveCount(0);
});

test('WP-068-AC3 UI-840 UI-090 review: Escape closes the policy dialog, then the tooltip, then the city', async ({
  page,
}) => {
  await openWalledCombatSave(page);
  await page.getByRole('button', { name: 'Rome' }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  await city.getByRole('button', { name: /^Food:/ }).dispatchEvent('mouseenter', {
    clientX: 800,
    clientY: 300,
  });
  const tooltip = page.locator('.number-tooltip');
  await expect(tooltip).toBeVisible();
  await page.getByRole('button', { name: 'Social policies' }).dispatchEvent('click');
  const policies = page.getByRole('dialog', { name: 'Policy trees' });
  await expect(policies).toBeVisible();
  await policies.getByRole('button', { name: 'Tradition', exact: true }).dispatchEvent('click');
  const confirmation = page.getByRole('dialog', { name: 'Adopt Tradition?' });
  await expect(confirmation).toBeVisible();
  await expect(tooltip).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(confirmation).toBeHidden();
  await expect(policies).toBeVisible();
  await expect(tooltip).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(policies).toBeHidden();
  await expect(tooltip).toBeVisible();
  await expect(city).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip).toHaveCount(0);
  await expect(city).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(city).toHaveCount(0);
});

test('WP-068a-AC2 ARCH-860 UI-840: a disabled action explains the command refusal on focus', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: /warrior/i }).click();
  const found = page.getByRole('button', { name: 'Found City' });
  await expect(found).toBeDisabled();
  await found.focus();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toHaveText('Only a Settler can found a city.');
  await page.screenshot({ path: info.outputPath('found-city-action-tooltip.png') });
  await page.keyboard.press('Enter');
  await expect(page.getByText('No city founded yet.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip).toHaveCount(0);
  await page.getByRole('button', { name: /settler/i }).click();
  await expect(found).toBeEnabled();
});

test('WP-068a-AC2 UI-850: unit hover explains content and Shift-click opens its Civilopedia', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  const settler = page.getByRole('button', { name: /settler.*MP/i });
  await settler.hover();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toContainText('Unlocked by:');
  await expect(tooltip).toContainText('Settler');
  await page.screenshot({ path: info.outputPath('unit-content-tooltip.png') });
  await settler.click({ modifiers: ['Shift'] });
  await expect(
    page.getByRole('dialog', { name: 'Civilopedia' }).getByRole('heading', { name: 'Settler' }),
  ).toBeVisible();
  await expect(settler).toHaveAttribute('aria-pressed', 'false');
});

test('WP-068b-AC2 ARCH-860 UI-850: an explored map tile exposes its site score breakdown', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('combobox', { name: 'Map lens' }).selectOption('1');
  const tiles = page
    .locator('[data-fog="visible"]:not([data-target])')
    .filter({ has: page.locator('title', { hasText: 'Site value:' }) });
  const index = await tiles.evaluateAll((entries) =>
    entries.findIndex((tile) => {
      const { left, top, width, height } = tile.querySelector('polygon')!.getBoundingClientRect();
      return (
        !tile.querySelector('.unit-marker, .city-marker') &&
        tile.contains(document.elementFromPoint(left + width / 2, top + height / 2))
      );
    }),
  );
  expect(index).toBeGreaterThanOrEqual(0);
  await tiles.nth(index).locator(':scope > polygon').first().click();
  const preview = page.locator('[aria-label="Tile preview"]');
  await expect(preview).toContainText('Water housing:');
  const value = preview.getByRole('button', { name: /site value/i });
  await value.scrollIntoViewIfNeeded();
  await page.mouse.move(1, 1);
  await value.hover();
  const tooltip = preview.getByRole('tooltip');
  await expect(tooltip).toContainText(/Ring [123]/i);
  await expect(tooltip).toContainText('Total:');
  await page.screenshot({ path: info.outputPath('map-site-breakdown.png') });
  await page.keyboard.press('Escape');
  await expect(tooltip).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Map lens' })).toHaveValue('1');
  await page.keyboard.press('Escape');
  await expect(preview).toHaveCount(0);
});

test('WP-068b-AC2 ARCH-860 UI-850: production Shift-click appends without opening Civilopedia', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  await page.getByText(/^Production · /).click();
  await page.getByRole('button', { name: 'Produce Warrior' }).click();
  await page.getByRole('button', { name: 'Produce Scout' }).click({ modifiers: ['Shift'] });
  const queue = page
    .getByText('Queue:', { exact: false })
    .filter({ has: page.getByRole('button', { name: 'Warrior', exact: true }) });
  await expect(queue).toHaveText('Queue: Warrior, Scout');
  await expect(page.getByRole('dialog', { name: 'Civilopedia' })).toBeHidden();
});

test('WP-068b review: crossing the board keeps the inspected site reachable', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('combobox', { name: 'Map lens' }).selectOption('1');
  const sites = page.locator('[data-fog="visible"]:not([data-target])').filter({
    has: page.locator('title', { hasText: /^Site value:/ }),
  });
  const site = sites.first();
  const tile = await site.getAttribute('data-tile');
  await site.locator(':scope > polygon').first().hover();
  const preview = page.locator('[aria-label="Tile preview"]');
  await expect(preview).toHaveCount(0);
  await site.locator(':scope > polygon').first().click();
  await expect(preview).toContainText(new RegExp(`^Tile ${tile} ·`));
  const value = preview.getByRole('button', { name: /site value/i });
  await value.scrollIntoViewIfNeeded();
  const other = sites.nth(1);
  await other.locator(':scope > polygon').first().hover();
  await page.waitForTimeout(350);
  await expect(preview).toHaveText(new RegExp(`^Tile ${tile} ·`));
  const box = (await value.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await expect(preview).toContainText(new RegExp(`^Tile ${tile} ·`));
  await value.hover();
  await expect(preview.getByRole('tooltip')).toContainText('Total:');
  await page.screenshot({ path: info.outputPath('retained-site-preview.png') });
  await site.locator(':scope > polygon').first().click();
  await expect(preview).toHaveCount(0);
});

test('WP-068b review: Tab reaches a resource hex without a map action', async ({ page }, info) => {
  await page.goto('/?seed=42');
  const board = page.getByLabel(/^Hex map/);
  const tile = await board.locator('[data-fog="visible"]:not([data-target])').evaluateAll((hexes) =>
    hexes
      .find((hex) => {
        const { left, top, width, height } = hex.querySelector('polygon')!.getBoundingClientRect();
        return (
          !hex.querySelector('.unit-marker, .city-marker') &&
          hex.querySelector('title') &&
          hex.contains(document.elementFromPoint(left + width / 2, top + height / 2))
        );
      })
      ?.getAttribute('data-tile'),
  );
  expect(tile).toBeTruthy();
  const hex = board.locator(`[data-tile="${tile}"]`);
  await board.focus();
  for (let i = 0; i < 30 && !(await hex.evaluate((node) => node === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(hex).toBeFocused();
  const preview = page.locator('[aria-label="Tile preview"]');
  await hex.press('Space');
  await page.keyboard.press('Tab');
  await expect(preview.getByRole('button')).toBeFocused();
  await preview.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('keyboard-resource-preview.png') });
});

test('WP-068b review: choosing an unmarked hex clears the tile preview', async ({ page }) => {
  await page.goto('/?seed=42');
  const board = page.getByLabel(/^Hex map/);
  const resource = board
    .locator('[data-fog="visible"]')
    .filter({ has: page.locator('title') })
    .first();
  const blank = board
    .locator('[data-fog="visible"]:not([data-target])')
    .filter({ hasNot: page.locator('title') })
    .first();
  await resource.locator(':scope > polygon').first().click();
  const preview = page.locator('[aria-label="Tile preview"]');
  await expect(preview).toBeVisible();
  await blank.locator(':scope > polygon').first().click();
  await expect(preview).toHaveCount(0);
});

test('WP-068b review: an empty yield hex deselects the unit and opens its preview', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: 'Yields (Y)', exact: true }).click();
  const warrior = page.getByRole('button', { name: /warrior/i });
  await warrior.click();
  const hex = page.getByRole('button', { name: /^Inspect tile / }).first();
  const tile = await hex.getAttribute('data-tile');
  await hex.locator(':scope > polygon').first().click();
  await expect(warrior).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByLabel('Tile preview')).toContainText(`Tile ${tile}`);
});

test('WP-068b review: inspecting a site keeps its Settler breakdown after deselecting', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: 'Yields (Y)', exact: true }).click();
  const settler = page.getByRole('button', { name: /settler/i });
  await settler.click();
  await page
    .getByRole('button', { name: /^Inspect tile / })
    .filter({ has: page.locator('title', { hasText: /^Site value:/ }) })
    .first()
    .press('Enter');
  await expect(settler).toHaveAttribute('aria-pressed', 'false');
  const lens = page.getByRole('combobox', { name: 'Map lens' });
  await expect(lens).toHaveValue('0');
  await lens.selectOption('3');
  const preview = page.getByLabel('Tile preview');
  await expect(preview.getByRole('button', { name: /site value/i })).toBeVisible();
  await expect(preview).toContainText('Water housing:');
  await page.screenshot({
    path: info.outputPath('settler-preview-after-deselection.png'),
    fullPage: true,
  });
});

test('WP-068b review: Escape returns focus to the board when the source hex lost its tab stop', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  const board = page.getByLabel(/^Hex map/);
  await page.getByRole('button', { name: /settler/i }).click();
  const site = board
    .getByRole('button', { name: /^Inspect tile \d+$/ })
    .filter({ has: page.locator('title', { hasText: /^Site value:/ }) })
    .filter({ has: page.locator('.lens-overlay > text[x="6"]:empty') })
    .first();
  const tile = await site.getAttribute('data-tile');
  const hex = board.locator(`[data-tile="${tile}"]`);
  await hex.press('Space');
  const preview = page.getByLabel('Tile preview');
  await expect(preview).toBeFocused();
  await expect(hex).not.toHaveAttribute('tabindex');
  await page.keyboard.press('Escape');
  await expect(preview).toHaveCount(0);
  await expect(board).toBeFocused();
});

test('WP-068b review: Tab after clicking a hex reaches its preview', async ({ page }) => {
  await page.goto('/?seed=42');
  const hex = page
    .getByRole('button', { name: /^Inspect tile / })
    .filter({ has: page.locator('title', { hasText: /^Bananas$/ }) });
  await hex.locator(':scope > polygon').first().click();
  await page.keyboard.press('Tab');
  await expect(
    page.getByLabel('Tile preview').getByRole('button', { name: 'Bananas' }),
  ).toBeFocused();
});

test('WP-068b review: Escape in the city screen leaves the map preview open', async ({ page }) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  await page.getByRole('button', { name: 'Yields (Y)', exact: true }).click();
  await page.getByRole('button', { name: /^Open city on tile/ }).click();
  const preview = page.getByLabel('Tile preview');
  await expect(preview).toBeVisible();
  const city = page.getByRole('region', { name: 'City screen' });
  await city.getByLabel('City name').press('Escape');
  await expect(city).toHaveCount(0);
  await expect(preview).toBeVisible();
  await preview.press('Escape');
  await expect(preview).toHaveCount(0);
});

test('WP-068b review: Shift-click explains a full production queue without changing it', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  await page.getByText(/^Production · /).click();
  const warrior = page.getByRole('button', { name: 'Produce Warrior' });
  const scout = page.getByRole('button', { name: 'Produce Scout' });
  await warrior.click();
  for (let i = 0; i < 4; i++) await warrior.click({ modifiers: ['Shift'] });
  const queue = page.getByText(/^Queue: Warrior/);
  await expect(queue).toHaveText('Queue: Warrior, Warrior, Warrior, Warrior, Warrior');
  await scout.click({ modifiers: ['Shift'] });
  await expect(page.getByRole('status')).toHaveText('The production queue is full.');
  await expect(queue).toHaveText('Queue: Warrior, Warrior, Warrior, Warrior, Warrior');
  await scout.click();
  await expect(page.getByText(/^Queue: Scout/)).toHaveText(
    'Queue: Scout, Warrior, Warrior, Warrior, Warrior',
  );
});

test('WP-068-AC2 UI-790 review: reselecting a Settler restores its automatic lens', async ({
  page,
}) => {
  await page.goto('/?seed=42');
  const settler = page.getByRole('button', { name: /settler/i });
  const lens = page.getByRole('combobox', { name: 'Map lens' });
  await settler.click();
  await expect(lens).toHaveValue('1');
  await page.keyboard.press('Escape');
  await expect(lens).toHaveValue('0');
  await page.keyboard.press('Escape');
  await expect(settler).toHaveAttribute('aria-pressed', 'false');
  await settler.click();
  await expect(lens).toHaveValue('1');
});

test('WP-068-AC2 UI-800 UI-820: legend keys match their overlays and yield numbers stay 12px at zoom', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  const legend = page.locator('[aria-label="Lens legend"]');
  const resources = page.getByRole('button', { name: 'Resource icons (Q)', exact: true });
  await expect(legend).toContainText('◆ Luxury');
  await resources.click();
  await expect(legend).toHaveCount(0);
  await page.getByRole('button', { name: 'Yields (Y)', exact: true }).click();
  await expect(legend).toContainText('f Food · p Production · g Gold');
  const lens = page.getByRole('combobox', { name: 'Map lens' });
  await lens.selectOption('3');
  await expect(legend).toContainText('◆ Luxury');
  await expect(legend).toContainText('✓ Owned source');
  await lens.selectOption('1');
  await page.getByRole('combobox', { name: 'Colour-blind mode' }).selectOption('Tritanopia');
  await expect(legend).not.toContainText('◆ Luxury');
  await resources.click();
  await expect(legend).toContainText('◆ Luxury');
  await expect(legend.locator('.dots')).toHaveCSS('background-color', 'rgb(0, 158, 115)');
  await expect(legend.locator('.waves')).toHaveCSS('background-color', 'rgb(204, 204, 204)');
  await expect(legend.locator('.hatch')).toHaveCSS('background-color', 'rgb(213, 94, 0)');

  const board = page.getByLabel(/^Hex map/);
  const text = board.locator('text.lens-number').filter({ hasText: /\d/ }).first();
  const fontSize = () =>
    text.evaluate(
      (node) =>
        parseFloat(getComputedStyle(node).fontSize) * (node as SVGTextElement).getScreenCTM()!.a,
    );
  await expect.poll(fontSize).toBeCloseTo(12, 1);
  const initial = await board.getAttribute('viewBox');
  await board.hover();
  await page.mouse.wheel(0, -300);
  await expect(board).not.toHaveAttribute('viewBox', initial!);
  await expect.poll(fontSize).toBeCloseTo(12, 1);
  await page.screenshot({ path: info.outputPath('tritanopia-legend-yields.png') });
});

test('WP-068 review: hide overlapping yield labels when zoomed out', async ({ page }, info) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: 'Yields (Y)', exact: true }).click();
  const board = page.getByLabel(/^Hex map/);
  const label = board.locator('text.lens-yield').filter({ hasText: /\d/ }).first();
  await board.hover();
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 200);
  await expect(label).toBeHidden();
  await page.screenshot({ path: info.outputPath('uncluttered-overview.png') });
  for (let i = 0; i < 16; i++) await page.mouse.wheel(0, -200);
  await expect(label).toBeVisible();
});

test('WP-068 review: maximum zoom shows yield labels at 900px', async ({ page }, info) => {
  await page.setViewportSize({ width: 900, height: 720 });
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: 'Yields (Y)', exact: true }).click();
  const board = page.getByLabel(/^Hex map/);
  const label = board.locator('text.lens-yield').filter({ hasText: /\d/ }).first();
  await expect(label).toBeHidden();
  await board.hover();
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, -200);
  await expect(label).toBeVisible();
  await page.screenshot({ path: info.outputPath('narrow-zoom-yields.png') });
});

test('WP-026-AC4 WP-068-AC2 UI-090 UI-790 UI-800: right-click moves through the lens and Escape clears one layer at a time', async ({
  page,
}, info) => {
  await page.goto('/?seed=43');
  const settler = page.getByRole('button', { name: /settler/i });
  await settler.click();
  const lens = page.getByRole('combobox', { name: 'Map lens', exact: true });
  await expect(lens).toHaveValue('1');
  await expect(lens.locator('option[value="7"]')).toHaveText(/deferred-to-WP-115/);
  await expect(lens.locator('option[value="8"]')).toHaveText(/deferred-to-WP-113/);
  await expect(page.locator('[data-fog="unexplored"] .lens-overlay')).toHaveCount(0);
  await expect(page.locator('[data-fog="visible"] .lens-overlay').first()).toBeAttached();
  await expect(
    page
      .locator('[data-fog="visible"] > title')
      .filter({ hasText: /Site value: .*Ring 1/ })
      .first(),
  ).toBeAttached();
  await page.screenshot({ path: info.outputPath('settler-lens.png') });
  const colourBlind = page.getByRole('combobox', { name: 'Colour-blind mode' });
  const legend = page.locator('[aria-label="Lens legend"]');
  await colourBlind.selectOption('Deuteranopia');
  await expect(legend.locator('.hatch')).toHaveCSS('background-color', 'rgb(230, 159, 0)');
  await expect(legend.locator('.dots')).toHaveCSS('background-color', 'rgb(90, 160, 255)');
  await expect(
    page.locator('.lens-overlay polygon[fill="url(#lens-hatch)"]').first(),
  ).toBeAttached();
  await page.screenshot({ path: info.outputPath('settler-lens-deuteranopia.png') });
  const targets = page.getByRole('button', { name: /^Move to tile / });
  const index = await targets.evaluateAll((tiles) =>
    tiles.findIndex((tile) => {
      const { left, top, width, height } = tile.querySelector('polygon')!.getBoundingClientRect();
      return tile.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    }),
  );
  expect(index).toBeGreaterThanOrEqual(0);
  const target = targets.nth(index);
  const destination = (await target.getAttribute('aria-label'))!.replace('Move to ', '');
  await target.locator(':scope > polygon').click({ button: 'right' });
  await expect(page.getByText(`Unit moved to ${destination}.`)).toBeVisible();
  await expect(lens).toHaveValue('1');
  await expect(settler).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(lens).toHaveValue('0');
  await expect(settler).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(settler).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Quicksave' })).toBeVisible();
});

test('WP-031 ARCH-980: found a city, move a Scout and end the turn with fog', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?seed=43');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  await expect(page.locator('[data-atlas-frame]').first()).toBeVisible();
  await page.getByText('Production · Rome').click();
  await page.getByRole('button', { name: 'Produce Warrior' }).click();
  await expect(page.getByRole('status')).toHaveText('Warrior: queued.');
  await page.getByText('Production · Rome').click();
  await page.getByText('Research', { exact: true }).click();
  await page.getByRole('button', { name: 'Research Pottery' }).click();
  await expect(page.getByRole('status')).toHaveText('Researching Pottery.');
  await page.getByText('Research', { exact: true }).click();
  await expect(page.getByRole('listitem')).toHaveText('Rome · Pop. 1');
  await page.getByRole('button', { name: /scout/i }).click();
  const fogged = page.locator('[data-fog="fogged"]');
  const before = await fogged.count();
  const destination = page.getByRole('button', { name: 'Move to tile 766', exact: true });
  const tile = await destination.getAttribute('data-tile');
  await destination.click();
  await expect(page.getByRole('status')).toHaveText(`Unit moved to tile ${tile}.`);
  await expect(fogged).not.toHaveCount(before);
  expect(await page.locator('[data-fog="unexplored"]').count()).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'End Turn' }).click();
  await expect(page.getByText('Turn 2', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Browser 4X' })).toHaveCSS(
    'font-family',
    'Cinzel, serif',
  );
  await expect(page.getByRole('region', { name: 'World map' })).toHaveCSS(
    'background-color',
    'rgb(42, 58, 76)',
  );
  expect(
    await page.evaluate(async () => (await document.fonts.load('600 32px Cinzel')).length),
  ).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('playable-slice.png'), fullPage: true });
});

test('WP-031-AC1 WP-030-AC1 ARCH-980 UI-140 UI-980: play five AI rounds and recover a quicksave from IndexedDB', async ({
  page,
}, info) => {
  const errors: string[] = [];
  const workers: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('worker', (worker) => workers.push(worker.url()));
  await page.goto('/?seed=42');
  await page.getByText('Game menu', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Quickload' })).toBeDisabled();
  await expect(page.getByText('No saved games')).toBeVisible();
  const seed = page.getByLabel('New game seed');
  await seed.fill(' ');
  await page.getByRole('button', { name: 'New Game' }).click();
  await expect(page.getByRole('alert')).toHaveText('Enter a seed to start a new game.');
  const original = await page.locator('svg[aria-label^="Hex map"]').getAttribute('aria-label');
  await seed.fill('42');
  await page.getByRole('button', { name: 'New Game' }).click();
  await expect(page.locator('svg[aria-label^="Hex map"]')).toHaveAttribute('aria-label', original!);
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  for (let turn = 2; turn <= 6; turn++) {
    await page.getByRole('button', { name: 'End Turn' }).click();
    await expect(page.getByText(`Turn ${turn}`, { exact: true })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('New turn started.');
  }
  expect(workers.some((url) => url.includes('ai.worker'))).toBe(true);
  await page.getByRole('button', { name: 'Quicksave' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved Turn 6.');
  await page.reload();
  await expect(page.getByText('Turn 1', { exact: true })).toBeVisible();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await expect(page.getByText('Turn 6', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 6.');
  await expect(
    page
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: 'Rome', exact: true }) }),
  ).toContainText('Rome');
  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('five-turn-save-load.png'), fullPage: true });
});

test('WP-029-AC4 VIC-920 VIC-940: quicksave survives a wall-clock rollback', async ({ page }) => {
  await page.goto('/?seed=42');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quicksave' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved Turn 1.');
  await page.evaluate(() => {
    const now = Date.now();
    Date.now = () => now - 60_000;
  });
  await page.getByRole('button', { name: 'End Turn' }).click();
  await expect(page.getByText('Turn 2', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Quicksave' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved Turn 2.');
  await page.reload();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Quickload' }).click();
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 2.');
});

test('WP-025-AC1 ARCH-820: wheel zoom and keyboard and pointer pan the board', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  const board = page.locator('svg[aria-label^="Hex map"]');
  const original = await board.getAttribute('viewBox');
  const box = (await board.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -200);
  await expect(board).not.toHaveAttribute('viewBox', original!);
  const zoomed = await board.getAttribute('viewBox');
  expect(Number(zoomed!.split(' ')[2])).toBeLessThan(Number(original!.split(' ')[2]));
  await board.press('ArrowRight');
  await expect(board).not.toHaveAttribute('viewBox', zoomed!);
  const panned = await board.getAttribute('viewBox');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 30, { steps: 5 });
  await page.mouse.up();
  await expect(board).not.toHaveAttribute('viewBox', panned!);
  await expect(page.getByRole('status')).toHaveText('Select a unit to start exploring.');
  await page.getByRole('button', { name: /settler/i }).click();
  await expect(board.locator('[data-tile][aria-label^="Select units"]').first()).toBeInViewport();
  await page.screenshot({ path: info.outputPath('camera.png'), fullPage: true });
});

test('WP-025-AC1 ARCH-820 UI-930: Tab reaches partially visible but not off-camera move targets', async ({
  page,
}, info) => {
  await page.goto('/?seed=38');
  await page.getByRole('button', { name: /scout/i }).click();
  const board = page.getByLabel(/^Hex map/);
  const target = board.getByRole('button', { name: /^Move to tile / }).first();
  await expect(target).toBeInViewport();
  const tile = await target.getAttribute('data-tile');
  const destination = board.locator(`[data-tile="${tile}"]`);
  const box = (await board.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -200);
  const edge = await board.evaluate((node) => {
    const svg = node as SVGSVGElement;
    return { scale: svg.getScreenCTM()!.a, left: svg.viewBox.baseVal.x };
  });
  const worldX = await destination.evaluate(
    (node) => (node as SVGGElement).transform.baseVal.getItem(0).matrix.e,
  );
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 - (worldX + 10 - edge.left) * edge.scale,
    box.y + box.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect
    .poll(async () => Number((await board.getAttribute('viewBox'))!.split(' ')[0]))
    .toBeCloseTo(worldX + 10, 0);
  await board.focus();
  for (
    let i = 0;
    i < 10 && !(await destination.evaluate((node) => node === document.activeElement));
    i++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(destination).toBeFocused();
  await page.screenshot({ path: info.outputPath('camera-edge-focus.png'), fullPage: true });
  for (let i = 0; i < 12; i++) await board.press('ArrowRight');
  await expect(destination.locator(':scope > polygon').first()).not.toBeInViewport();
  await board.press('Tab');
  await expect(page.getByRole('button', { name: /settler/i })).toBeFocused();
  for (let i = 0; i < 12; i++) await board.press('ArrowLeft');
  await expect(target).toBeInViewport();
  await target.press('Enter');
  await expect(page.getByRole('status')).toHaveText(`Unit moved to tile ${tile}.`);
});

test('WP-030-AC1 WP-030-AC3 UI-140 UI-980: choose a map type and browse named saves', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByLabel('Map type').selectOption('maptype.pangaea');
  await page.getByRole('button', { name: 'New Game' }).click();
  await expect(page.getByRole('heading', { name: 'Pangaea' })).toBeVisible();
  await page.getByText('Save browser', { exact: true }).click();
  await page.getByLabel('Save name').fill('  ');
  await page.getByRole('button', { name: 'Save game', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Enter a save name of 1–40 characters.');
  await expect(page.getByText('No saved games')).toBeVisible();
  await page.getByLabel('Save name').fill('Island journal');
  await page.getByRole('button', { name: 'Save game', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Saved games' })).toContainText(
    'Island journal · named · Turn 1',
  );
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Continents' })).toBeVisible();
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByText('Save browser', { exact: true }).click();
  await page.getByRole('button', { name: 'Load Island journal' }).click();
  await expect(page.getByRole('status')).toHaveText('Loaded Turn 1.');
  await expect(page.getByRole('heading', { name: 'Pangaea' })).toBeVisible();
  await expect(page.getByLabel('Map type')).toHaveValue('maptype.pangaea');
  await page.screenshot({ path: info.outputPath('save-browser.png'), fullPage: true });
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Delete Island journal' }).click();
  await expect(page.getByText('No saved games')).toBeVisible();
});

test('WP-028-AC1 WP-028-AC2 WP-068-AC3 UI-380 UI-400 UI-830 UI-840: inspect a city and queue a research path', async ({
  page,
}, info) => {
  await page.goto('/?seed=42');
  await page.getByRole('button', { name: /settler/i }).click();
  await page.getByRole('button', { name: 'Found City' }).click();
  await page.getByRole('button', { name: /^Open city on tile/ }).click();
  const city = page.getByRole('region', { name: 'City screen' });
  await expect(city.getByRole('heading', { name: /Rome/ })).toBeVisible();
  const food = city.getByRole('button', { name: /^Food:/ });
  await food.scrollIntoViewIfNeeded();
  await food.evaluate((button) => button.focus({ preventScroll: true }));
  const breakdown = city.getByRole('tooltip');
  await expect(breakdown.getByText(/^City Center:/)).toBeVisible();
  await expect(breakdown.locator('strong')).toHaveText([/^Food:/, /^Total:/]);
  await page.screenshot({ path: info.outputPath('yield-breakdown.png') });
  await page.keyboard.press('Escape');
  await expect(breakdown).toHaveCount(0);
  await city.getByRole('button', { name: 'Buildings' }).click();
  await expect(city.getByText('Palace', { exact: true })).toBeVisible();
  await city.getByLabel('City name').fill('Harbor');
  await city.getByRole('button', { name: 'Rename' }).click();
  await expect(city.getByRole('heading', { name: /Harbor/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('city-screen.png'), fullPage: true });
  await city.getByRole('button', { name: 'Close city' }).click();
  await expect(city).toHaveCount(0);
  await page.getByText('Research', { exact: true }).click();
  await page.getByText('Research tree', { exact: true }).click();
  const writing = page.getByRole('button', { name: 'Plan Writing' });
  await expect(writing.locator('..')).toContainText('Path: Astrology → Pottery → Writing');
  await writing.click();
  await expect(page.getByText('Queue: Astrology, Pottery, Writing')).toBeVisible();
  await page.screenshot({ path: info.outputPath('research-tree.png'), fullPage: true });
});

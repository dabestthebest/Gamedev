import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { policySmokeSave } from '../support/policySmokeSave.ts';

async function watchAudio(page: Page) {
  const played: string[] = [];
  let contexts = 0;
  await page.exposeFunction('recordAudioStart', (sound: string) => played.push(sound));
  await page.exposeFunction('recordAudioContext', () => ++contexts);
  await page.route('**/assets/audio/sfx/*.mp3', (route) =>
    route.fulfill({ body: new URL(route.request().url()).pathname.split('/').pop()! }),
  );
  await page.addInitScript(() => {
    const buffers = new WeakMap<AudioBuffer, string>();
    const hooks = window as typeof window & {
      recordAudioStart(sound: string): void;
      recordAudioContext(): void;
    };
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        hooks.recordAudioContext();
      }
      override async decodeAudioData(bytes: ArrayBuffer) {
        const buffer = this.createBuffer(1, 1, this.sampleRate);
        buffers.set(buffer, new TextDecoder().decode(bytes));
        return buffer;
      }
      override createBufferSource() {
        const source = super.createBufferSource();
        const start = source.start.bind(source);
        source.start = (...args) => {
          if (source.buffer) hooks.recordAudioStart(buffers.get(source.buffer) ?? '');
          start(...args);
        };
        return source;
      }
    };
  });
  return { played, contexts: () => contexts };
}

test('WP-165-AC1 ART-860: Escape does not consume the audio unlock gesture', async ({ page }) => {
  const audio = await watchAudio(page);
  await page.goto('/?seed=42');
  const menu = page.getByText('Game menu', { exact: true });
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(audio.contexts()).toBe(0);
  const effects = page.waitForResponse('**/assets/audio/sfx/ui_click.mp3');
  await menu.click();
  await effects;
  expect(audio.contexts()).toBe(1);
});

test('WP-165-AC1 ART-960: Reports plays open and close cues for both click and shortcuts', async ({
  page,
}) => {
  const { played } = await watchAudio(page);
  await page.goto('/?seed=42');
  const effects = page.waitForResponse('**/assets/audio/sfx/ui_close.mp3');
  const menu = page.getByText('Game menu', { exact: true });
  await menu.click();
  await effects;
  await menu.click();
  await expect.poll(() => played).toContain('ui_close.mp3');
  played.length = 0;
  await page.getByRole('button', { name: /^Reports/ }).click();
  const reports = page.getByRole('dialog', { name: 'Reports' });
  await expect(reports).toBeVisible();
  await expect.poll(() => played).toEqual(['ui_open.mp3']);
  await page.keyboard.press('Escape');
  await expect(reports).toBeHidden();
  await expect.poll(() => played).toEqual(['ui_open.mp3', 'ui_close.mp3']);
  await page.keyboard.press('F3');
  await expect(reports).toBeVisible();
  await expect.poll(() => played).toEqual(['ui_open.mp3', 'ui_close.mp3', 'ui_open.mp3']);
});

for (const dismissal of ['timer', 'button'] as const) {
  test(`WP-165-AC1 ART-960 ART-970: victory banner uses end music with ${dismissal} dismissal`, async ({
    page,
  }) => {
    const { played } = await watchAudio(page);
    await page.goto('/?seed=wp165-banner');
    const menu = page.getByText('Game menu', { exact: true });
    await expect(menu).toBeVisible();
    const effects = Promise.all([
      page.waitForResponse('**/assets/audio/sfx/ui_open.mp3'),
      page.waitForResponse('**/assets/audio/sfx/ui_close.mp3'),
    ]);
    await page.keyboard.press('Tab');
    await effects;
    await menu.click();
    await expect.poll(() => played).toContain('ui_open.mp3');
    played.length = 0;

    const endTrack = page.waitForResponse('**/assets/audio/music/news-of-sorrow.mp3');
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Retire game' }).click();
    const banner = page.getByRole('dialog', { name: 'Victory banner' });
    await expect(banner.getByRole('heading', { name: 'Defeat · Retired' })).toBeVisible();
    await endTrack;
    if (dismissal === 'button')
      await banner.getByRole('button', { name: 'View end screen' }).click();
    await expect(page.getByRole('region', { name: 'End screen', exact: true })).toBeVisible({
      timeout: 8000,
    });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    expect(played.filter((sound) => sound === 'ui_open.mp3' || sound === 'ui_close.mp3')).toEqual(
      dismissal === 'button' ? ['ui_close.mp3'] : [],
    );
  });
}

test('WP-165-AC1 ART-960: policy confirmation replaces the dialog close cue', async ({ page }) => {
  const { played } = await watchAudio(page);
  const { data, ...fixture } = await policySmokeSave();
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
  await page.getByRole('button', { name: 'Tradition', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Adopt Tradition?' });
  await expect(dialog).toBeVisible();
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  played.length = 0;
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('status')).toHaveText('Adopted Tradition.');
  await expect
    .poll(() => played.filter((sound) => ['ui_confirm.mp3', 'ui_close.mp3'].includes(sound)))
    .toEqual(['ui_confirm.mp3']);
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
]) {
  test(`WP-165-AC1 WP-165-AC2 ART-860 ART-870: gesture starts audio and Options persist at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const media: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/assets/audio/')) media.push(request.url());
    });
    await page.goto('/?seed=42');
    const menu = page.getByText('Game menu', { exact: true });
    await expect(menu).toBeVisible();
    expect(media).toEqual([]);
    await menu.click();
    await expect.poll(() => media.some((url) => url.endsWith('/reign.mp3'))).toBe(true);
    await expect.poll(() => media.some((url) => url.endsWith('/ui_click.mp3'))).toBe(true);
    await page.getByRole('button', { name: 'Options', exact: true }).click();
    const options = page.getByRole('dialog', { name: 'Options' });
    await options.getByRole('button', { name: 'Audio', exact: true }).click();
    await expect(options.getByLabel('Master volume')).toHaveValue('80');
    await expect(options.getByLabel(/ambience/i)).toHaveCount(0);
    await options.getByLabel('Music volume').selectOption('35');
    await options.getByLabel('Mute music').check();
    await page.reload();
    await menu.click();
    await page.getByRole('button', { name: 'Options', exact: true }).click();
    await options.getByRole('button', { name: 'Audio', exact: true }).click();
    await expect(options.getByLabel('Music volume')).toHaveValue('35');
    await expect(options.getByLabel('Mute music')).toBeChecked();
    if (process.env.WP165_SCREEN_DIR)
      await page.screenshot({
        path: `${process.env.WP165_SCREEN_DIR}/options-${viewport.width}x${viewport.height}.png`,
      });
  });
}

test('WP-165-AC3 ART-850: noaudio keeps the browser silent after a gesture', async ({ page }) => {
  const media: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/assets/audio/')) media.push(request.url());
  });
  await page.goto('/?noaudio=1');
  await page.getByText('Game menu', { exact: true }).click();
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Options' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(media).toHaveLength(0);
});

import { expect, test } from 'vitest';
import { defaults, readSettings, SETTINGS_KEY } from '#client/state/settings.ts';

test('WP-160-AC5 UI-920: invalid or inaccessible preferences leave defaults and do not write', () => {
  expect(readSettings({ getItem: () => '{"uiScale":88,"lessons":false}' })).toEqual(defaults());
  expect(
    readSettings({
      getItem: () => {
        throw new Error('storage disabled');
      },
    }),
  ).toEqual(defaults());
});

test('WP-160-AC4 UI-920: read valid preferences reproducibly under SETTINGS_KEY', () => {
  const storage = {
    getItem: (key: string) =>
      key === SETTINGS_KEY ? '{"lessons":false,"lessonsSeen":["start"],"uiScale":115}' : null,
  };
  expect(readSettings(storage)).toEqual({
    ...defaults(),
    lessons: false,
    lessonsSeen: ['start'],
    uiScale: 115,
  });
  expect(readSettings(storage)).toEqual(readSettings(storage));
});

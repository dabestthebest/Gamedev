import { expect, test } from 'vitest';
import { RecordingAudioEngine } from '#client/audio/index.ts';
import { notificationSound } from '#client/ui/notificationAudio.ts';
import type { NotificationEntry } from '#client/ui/notificationEvents.ts';
import type { GameEvent } from '#rules/api.ts';

const warning: NotificationEntry = {
  kind: 'loyaltyWarning',
  level: 'popup',
  sound: true,
  urgent: false,
  seq: 2,
  turn: 1,
  text: 'Loyalty warning',
  group: '1',
  target: { screen: 'none' },
};

test('WP-165-AC1 ART-965: picks popup over toast, suppresses direct and generic event sounds', () => {
  const audio = new RecordingAudioEngine();
  const war: GameEvent = {
    type: 'WarDeclared',
    aggressor: 1,
    target: 0,
    joined: [],
    casusBelli: 'casus.surprise',
    reason: null,
    seq: 1,
    turn: 1,
    seenBy: [0],
  };
  const declaration = { ...warning, kind: 'warDeclaredOnYou', seq: 1 } as const;
  expect(notificationSound([declaration], [war], audio)).toBeNull();
  expect(notificationSound([declaration, { ...warning, level: 'toast' }], [war], audio)).toBe(
    'ui.notify',
  );
  expect(notificationSound([{ ...warning, level: 'toast' }, warning], [], audio)).toBe('ui.alert');
  expect(notificationSound([{ ...warning, sound: false }], [], audio)).toBeNull();
  expect(notificationSound([{ ...warning, level: 'log' }], [], audio)).toBeNull();
  expect(
    notificationSound(
      [{ ...warning, kind: 'cityRevolted' }],
      [
        { type: 'CityRevolted', city: 1, from: 0, seq: 2, turn: 1, seenBy: [0] },
        {
          type: 'CityTransferred',
          city: 1,
          from: 0,
          to: 2,
          how: 'revolted',
          originalCapital: false,
          seq: 3,
          turn: 1,
          seenBy: [0],
        },
      ],
      audio,
    ),
  ).toBeNull();
});

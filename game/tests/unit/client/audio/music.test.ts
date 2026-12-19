import { afterEach, expect, test, vi } from 'vitest';
import { AudioBuses } from '#client/audio/buses.ts';
import { Music } from '#client/audio/music.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test('WP-165-AC2 ART-870: audio gain is quadratic, mute preserves volume and invalid volume is ignored', () => {
  const buses = new AudioBuses();
  expect([buses.gain('master'), buses.gain('music'), buses.gain('ambience')]).toEqual([
    expect.closeTo(0.64),
    0.36,
    0.36,
  ]);
  buses.setMuted('music', true);
  buses.setVolume('music', 70);
  expect(buses.gain('music')).toBe(0);
  buses.setVolume('music', NaN);
  buses.setMuted('music', false);
  expect(buses.gain('music')).toBeCloseTo(0.49);
  buses.setHidden(true);
  expect(buses.gain('master')).toBe(0);
  buses.setHidden(false);
  expect(buses.gain('master')).toBeCloseTo(0.64);
});

function musicFixture(random: () => number) {
  vi.useFakeTimers();
  vi.stubGlobal(
    'Audio',
    class {
      src = '';
      play = vi.fn(async () => {});
    },
  );
  const gain = {
    connect: () => gain,
    gain: {
      cancelAndHoldAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
    },
  };
  const context = {
    currentTime: 0,
    createGain: () => gain,
    createMediaElementSource: () => gain,
  } as unknown as AudioContext;
  return new Music(context, {} as GainNode, random);
}

test('WP-165-AC4 ART-920 ART-970: era updates wait, entering war switches after fade', () => {
  const music = musicFixture(() => 0);
  const classical = { screen: 'game', era: 'era.classical', ended: null, atWar: false } as const;
  music.update(classical);
  vi.advanceTimersByTime(0);
  expect(music.element.src).toMatch(/teller-of-the-tales/);
  const medieval = { ...classical, era: 'era.medieval' } as const;
  music.update(medieval);
  vi.advanceTimersByTime(1000);
  expect(music.element.src).toMatch(/teller-of-the-tales/);
  music.element.onended?.(new Event('ended'));
  vi.advanceTimersByTime(3000);
  expect(music.element.src).toMatch(/the-britons/);
  music.update({ ...medieval, atWar: true });
  vi.advanceTimersByTime(999);
  expect(music.element.src).toMatch(/the-britons/);
  vi.advanceTimersByTime(1);
  expect(music.element.src).toMatch(/crusade/);
});

test('WP-165-AC4 ART-920: streamed tracks use the deployment base path', () => {
  vi.stubEnv('BASE_URL', '/play/');
  const music = musicFixture(() => 0);
  music.update({ screen: 'menu', era: 'era.ancient', ended: null, atWar: false });
  vi.advanceTimersByTime(0);
  expect(music.element.src).toBe('/play/assets/audio/music/reign.mp3');
});

test('WP-165-AC4 ART-980: refill swaps the first two tracks to avoid a repeat', () => {
  const random = vi
    .fn(() => 0)
    .mockReturnValueOnce(0.99)
    .mockReturnValueOnce(0.99);
  const music = musicFixture(random);
  const advance = () => {
    music.element.onended?.(new Event('ended'));
    vi.advanceTimersByTime(3000);
  };
  music.update({ screen: 'game', era: 'era.classical', ended: null, atWar: false });
  vi.advanceTimersByTime(0);
  expect(music.element.src).toMatch(/angevin/);
  advance();
  expect(music.element.src).toMatch(/ishikari-lore/);
  advance();
  expect(music.element.src).toMatch(/teller-of-the-tales/);
  advance();
  expect(music.element.src).toMatch(/angevin/);
  advance();
  expect(music.element.src).toMatch(/teller-of-the-tales/);
  advance();
  expect(music.element.src).toMatch(/ishikari-lore/);
});

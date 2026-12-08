import { expect, test } from 'vitest';
import { NOISE_SCALE, octaveNoise, valueNoise } from '#core/noise.ts';

test('ARCH-610: octave samples are bounded integers and one octave equals its sample', () => {
  const samples = Array.from({ length: 32 }, (_, i) => valueNoise(93, i - 32, i + 1, 8));
  expect(
    samples.every((value) => Number.isInteger(value) && value >= 0 && value < NOISE_SCALE),
  ).toBe(true);
  expect(new Set(samples).size).toBeGreaterThan(1);
  expect(octaveNoise(93, -32, 1, [{ period: 8, weight: 5 }])).toBe(samples[0]);
});

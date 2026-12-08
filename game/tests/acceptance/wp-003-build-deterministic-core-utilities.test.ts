import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { AI_POWER_X100, COMBAT_BASE_X100, POW15_X1000 } from '#core/_generated/tables.ts';
import { idiv, ipow, isqrt, mulDivFloor, pctOf, round5T10, roundHalfUp } from '#core/fixed.ts';
import { canonicalJson, hashState } from '#core/hash.ts';
import { hexRing, hexSpiral, tileIndex, tileNeighbour, toAxial, toOffset } from '#core/hex.ts';
import { int, nextU32, rngFor, seedRng, shuffle, weighted } from '#core/rng.ts';
import { applyEffects } from '#rules/effects/apply.ts';
import { generateTables } from '#tools/tables/generate.ts';

test('WP-003-AC1 WP-003-AC2 ARCH-210 ARCH-220 ARCH-230: fixed-point floor and non-wrapping tile indices at boundaries', () => {
  expect(idiv(-7, 3)).toBe(-3);
  expect(idiv(7, -3)).toBe(-3);
  expect(idiv(Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER)).toBe(0);
  expect(mulDivFloor(-8, 3, 5)).toBe(-5);
  expect(roundHalfUp(-5, 2)).toBe(-2);
  expect(round5T10(125)).toBe(150);
  expect(round5T10(124)).toBe(100);
  expect(isqrt(Number.MAX_SAFE_INTEGER)).toBe(94906265);
  expect(ipow(-3, 3)).toBe(-27);
  expect(tileIndex({ col: 3, row: 2 }, 5, 4)).toBe(13);
  expect(tileNeighbour(5, 1, 5, 4)).toBe(1);
  expect(tileNeighbour(0, 3, 5, 4)).toBeNull();
});

test('WP-003-AC3 ARCH-250 ARCH-260: exact percentage contributions and ordered odd-r hex rings', () => {
  for (const [base, contribution, total] of [
    [70, 7, 77],
    [85, 8, 93],
  ] as const) {
    expect(pctOf(base, 10)).toBe(contribution);
    expect(base + contribution).toBe(total);
    const breakdown = applyEffects(
      [base],
      [
        {
          source: { kind: 'system', id: 'fixture', civ: null, city: null },
          effect: { kind: 'yield.percent', scope: 'allCities', params: { amount: 10 }, when: [] },
        },
      ],
      () => ({ kind: 'percent', amount: 10 }),
    );
    expect(breakdown.total).toBe(total);
    expect(breakdown.parts.map(({ amount }) => amount)).toEqual([base, contribution]);
    expect(breakdown.parts.reduce((sum, { amount }) => sum + amount, 0)).toBe(total);
  }
  expect(toAxial({ col: 3, row: 3 })).toEqual({ q: 2, r: 3 });
  expect(toOffset({ q: 2, r: 3 })).toEqual({ col: 3, row: 3 });
  expect(hexRing({ q: 0, r: 0 }, 1)).toEqual([
    { q: -1, r: 1 },
    { q: 0, r: 1 },
    { q: 1, r: 0 },
    { q: 1, r: -1 },
    { q: 0, r: -1 },
    { q: -1, r: 0 },
  ]);
  expect(hexSpiral({ q: 0, r: 0 }, 4)).toHaveLength(61);
});

test('WP-003-AC3 WP-003-AC5 ARCH-590 ARCH-T5: generated tables match canonical anchors and exact bytes', () => {
  expect([0, 10, -10, 17, 30, -100, 100].map((d) => COMBAT_BASE_X100[100 + d])).toEqual([
    3000, 4475, 2011, 5922, 9960, 55, 163794,
  ]);
  expect([0, 20, 50, 100].map((cs) => AI_POWER_X100[cs])).toEqual([100, 495, 5460, 298096]);
  expect([2, 4, 9].map((n) => POW15_X1000[n])).toEqual([2828, 8000, 27000]);
  const checkedIn = readFileSync(
    new URL('../../src/core/_generated/tables.ts', import.meta.url),
    'utf8',
  );
  expect(generateTables()).toBe(checkedIn);
  expect(generateTables()).toBe(checkedIn);
});

test('WP-003-AC3 WP-003-AC5 ARCH-600: seed independent streams and repeat exact draws', () => {
  for (let attempt = 0; attempt < 2; attempt++) {
    const combat = seedRng('wp-003', 'combat');
    const general = seedRng('wp-003', 'general');
    nextU32(general);
    expect(Array.from({ length: 4 }, () => nextU32(combat))).toEqual([
      3487476261, 1643377612, 1775639068, 1833801568,
    ]);
  }
  expect(weighted(rngFor('wp-003', 'weighted'), [0, 9, 0])).toBe(1);
  const original = [1, 2, 3, 4];
  expect(shuffle(rngFor('wp-003', 'shuffle'), original)).toBe(original);
  expect(original).toEqual(expect.arrayContaining([1, 2, 3, 4]));
});

test('WP-003-AC4 WP-003-AC6 ARCH-630 ARCH-T11: canonical keys and invalid-input refusal', () => {
  expect(canonicalJson({ '2': true, '10': null })).toBe('{"10":null,"2":true}');
  expect(hashState({ units: { 7: { hp: 30 } }, turn: 1 })).toBe('11f3c54f6de65668a275d2789a5d2e0d');
  expect(hashState({ turn: 1, units: { 7: { hp: 30 } } })).toBe('11f3c54f6de65668a275d2789a5d2e0d');
  expect(hashState({ turn: 1, units: { 7: { hp: 31 } } })).not.toBe(
    '11f3c54f6de65668a275d2789a5d2e0d',
  );
  expect(() => canonicalJson({ hp: 1.5 })).toThrow(TypeError);
  const stream = seedRng('wp-003', 'combat');
  const snapshot = [...stream];
  expect(() => int(stream, 2, 1)).toThrow(RangeError);
  expect(stream).toEqual(snapshot);
});

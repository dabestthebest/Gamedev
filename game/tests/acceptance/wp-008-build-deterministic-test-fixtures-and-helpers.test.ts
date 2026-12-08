import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { canonicalJson, checkInvariants, hashState } from '#rules/api.ts';
import { dispatch, expectInvariants, loadMapFixture, makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

test('WP-008-AC1 WP-008-AC2 WP-008-AC3 WP-008-AC4 WP-008-AC6 ARCH-940 TEST-150 TEST-180 TEST-200: load a repeatable odd-r map and dispatch through the API', () => {
  const fixture = loadMapFixture('odd-r');
  const { state, ctx, tiles, units } = fixture;
  expect(state.map.tiles[tiles.B!]).toMatchObject({
    terrain: 'ter.grassland',
    relief: 'hills',
    rivers: 8,
  });
  expect(state.units[units.A!]).toMatchObject({ type: 'unit.scout', moves: 12 });
  const before = hashState(state);
  expect(before).toBe(hashState(loadMapFixture('odd-r').state));
  expect(dispatch(fixture, { type: 'MoveUnit', civ: 1, unit: units.A!, path: [tiles.B!] }).ok).toBe(
    false,
  );
  expect(hashState(state)).toBe(before);
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test('WP-008-AC5 TEST-110 TEST-120 TEST-160: malformed grammar and rule overrides are rejected without changing the frozen base', () => {
  expect(() => makeState(['gA', 'g.'])).toThrow('row 1 must start with one space');
  expect(() => makeState(['gAgA'])).toThrow("duplicate label 'A'");
  const rules = testRuleset();
  const patch = { 'units.json': { 'unit.scout': { moves: 2.5 } } };
  expect(withRules(rules, patch).records['unit.scout']!.moves).toBe(10);
  expect(rules.records['unit.scout']!.moves).toBe(12);
  expect(Object.isFrozen(rules.records['unit.scout'])).toBe(true);
  expect(() => withRules(rules, { 'units.json': { 'unit.scout': { moves: 2.1 } } })).toThrow();
});

test('WP-008-AC6 TEST-290: report every violated invariant even after a rejected fixture command', () => {
  const fixture = loadMapFixture('odd-r');
  expectInvariants(fixture.state, fixture.ctx);
  fixture.state.civs[0]!.gold = -10;
  fixture.state.civs[1]!.gold = -10;
  expect(() =>
    dispatch(fixture, {
      type: 'MoveUnit',
      civ: 1,
      unit: fixture.units.A!,
      path: [fixture.tiles.B!],
    }),
  ).toThrow(/Negative civilisation stockpile for 0\n.*Negative civilisation stockpile for 1/);
});

test('WP-008-AC4 TEST-210: the art calibration state is canonical and every probe is visible', () => {
  const { state, ctx } = loadMapFixture('art-calibration');
  const saved = readFileSync(
    new URL('../fixtures/states/art-calibration.json', import.meta.url),
    'utf8',
  );
  expect(saved).toBe(canonicalJson(state) + '\n');
  expect(ctx.cache.visible.get(0)?.size).toBe(35);
  expect(state.log.entries).toEqual([]);
  expectInvariants(state, ctx);
});

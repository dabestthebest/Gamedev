import { expect, test } from 'vitest';
import { applyCommand, hashState } from '#rules/api.ts';
import { applyAttitudeModifier, updateAttitude } from '#rules/diplomacy/attitude.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import {
  allied,
  allowsMultilateralTreaties,
  attitude,
  attitudeHistory,
  friends,
  grantsPassage,
  hasTreaty,
  isMet,
  pact,
  relationship,
  viewOf,
} from '#rules/diplomacy/selectors.ts';
import { canEnterTerritory } from '#rules/movement/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';

function contactFixture() {
  const fixture = makeState(['gAgBgCgDgEgFgGgHgIgJgK'], {
    turn: 10,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
    units: { A: { owner: 0, type: 'unit.warrior' }, D: { owner: 1, type: 'unit.warrior' } },
  });
  const { state, ctx, tiles } = fixture;
  const unit = Object.values(state.units).find(({ owner }) => owner === 0)!;
  const result = applyCommand(
    state,
    { type: 'MoveUnit', civ: 0, unit: unit.id, path: [tiles.B!] },
    ctx,
  );
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.reason);
  return { ...fixture, result };
}

test('WP-106-AC1 WP-106-AC2 WP-106-AC6 DIP-010 DIP-020 DIP-025 DIP-030: movement meets majors privately and deterministically', () => {
  const { state, ctx, result } = contactFixture();
  expect(result.events.filter(({ type }) => type === 'CivsMet')).toEqual([
    expect.objectContaining({ a: 0, b: 1, turn: 10, seenBy: [0, 1] }),
  ]);
  expect(Object.keys(state.diplomacy.pairs)).toEqual(['0:1', '0:2', '1:2']);
  expect(Object.keys(state.diplomacy.views)).toEqual(['0>1', '0>2', '1>0', '1>2', '2>0', '2>1']);
  expect(relationship(state, ctx.rules, 0, 2)).toBeNull();
  expect(attitude(state, ctx.rules, 2, 0)).toBeNull();
  expect(isMet(state, 0, 1)).toBe(true);
  const repeated = contactFixture();
  expect(hashState(repeated.state)).toBe(hashState(state));
  expect(repeated.result.events).toEqual(result.events);
});

test('WP-106-AC3 WP-106-AC4 DIP-040 DIP-050 DIP-060 DIP-070 DIP-080: passage and relationship distinguish unmet majors, treaties and war', () => {
  const { state, ctx } = contactFixture();
  viewOf(state, 2, 0)!.openBorders = true;
  expect(canEnterTerritory(state, 0, 2)).toBe(false);
  expect(grantsPassage(state, 2, 0)).toBe(false);
  viewOf(state, 1, 0)!.openBorders = true;
  expect(canEnterTerritory(state, 0, 1)).toBe(true);
  expect(grantsPassage(state, 1, 0)).toBe(true);
  expect(relationship(state, ctx.rules, 0, 1)?.label).toBe('neutral');
  const pair = addPair(state, '0:1');
  pair.alliance = {
    since: 10,
    points: 0,
    level: 2,
    endsTurn: null,
    lastEurekaTurn: null,
    noticeBy: null,
  };
  for (const test of [allied, friends, pact, hasTreaty]) expect(test(state, 0, 1)).toBe(true);
  expect(relationship(state, ctx.rules, 0, 1)).toMatchObject({ label: 'allied', allianceLevel: 2 });
  pair.status = 'war';
  expect(relationship(state, ctx.rules, 0, 1)?.label).toBe('war');
  expect(allowsMultilateralTreaties(state)).toBe(true);
  state.civs[2]!.alive = false;
  expect(allowsMultilateralTreaties(state)).toBe(false);
});

test('WP-106-AC4 WP-106-AC5 DIP-100 DIP-110 DIP-120 DIP-130 DIP-140 DIP-150: grouped reasons, decay, expiry, and bounded history', () => {
  const { state, ctx } = contactFixture();
  const events: unknown[] = [];
  const active = {
    ...ctx,
    emit: (event: unknown) => {
      events.push(event);
    },
  };
  const from = 1;
  const to = 0;
  const view = viewOf(state, from, to)!;
  view.openBorders = true;
  viewOf(state, to, from)!.openBorders = true;
  view.cooldowns.demand = 43;
  state.meta.turn = 40;
  for (let i = 0; i < 4; i++)
    applyAttitudeModifier(state, active, from, to, 'attitude.settled_near');
  for (let i = 0; i < 4; i++)
    applyAttitudeModifier(state, active, from, to, 'attitude.converted_our_cities');
  expect(events).toHaveLength(8);
  expect(view.modifiers.find(({ key }) => key === 'attitude.settled_near')?.value).toBe(-90);
  for (let turn = 40; turn < 47; turn++) {
    state.meta.turn = turn;
    updateAttitude(state, active);
  }
  state.meta.turn = 47;
  expect(attitude(state, ctx.rules, from, to)).toMatchObject({
    total: -1,
    band: 'neutral',
    lines: [
      { key: 'attitude.years_of_peace', shown: 7 },
      { key: 'attitude.open_borders', shown: 6 },
      { key: 'attitude.settled_near', value: -83, shown: -8 },
      { key: 'attitude.converted_our_cities', shown: -6, count: 4 },
    ],
  });
  expect(view.cooldowns).toEqual({});
  for (let turn = 47; turn < 70; turn++) {
    state.meta.turn = turn;
    updateAttitude(state, active);
  }
  expect(view.modifiers.map(({ key }) => key)).toEqual(['attitude.settled_near']);
  expect(attitudeHistory(state, from, to)).toHaveLength(10);
});

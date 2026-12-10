import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { allianceLevel } from '#rules/api.ts';
import { predict } from '#rules/combat/land.ts';
import { updateAttitude } from '#rules/diplomacy/attitude.ts';
import { settleContact } from '#rules/diplomacy/contact.ts';
import { pairOf } from '#rules/diplomacy/selectors.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const { state, ctx, units, tiles } = makeState(['gAgBgCgDgEgFg.g.'], {
    turn: 60,
    gold: { 0: 100 },
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { civType: 'civ.egypt' },
    ],
    units: {
      A: { owner: 0, type: 'unit.warrior' },
      B: { owner: 2, type: 'unit.warrior' },
      C: { owner: 1, type: 'unit.warrior' },
      D: { owner: 1, type: 'unit.warrior' },
      E: { owner: 1, type: 'unit.warrior' },
      F: { owner: 1, type: 'unit.warrior' },
    },
  });
  const step = (run: typeof settleContact) =>
    transact(state, ctx, SYSTEMS, (active) => run(state, active), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
  step(settleContact);
  for (const { id, kind } of state.civs) {
    if (kind !== 'major') continue;
    state.tech.civs[id] = {
      known: [],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  }
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) pairOf(state, a, b)!.met = 1;
  return { state, ctx, units, tiles, step };
}

const alliance = {
  since: 50,
  level: 3 as const,
  points: 500,
  endsTurn: null,
  noticeBy: null,
  lastEurekaTurn: null,
};

test('WP-108c-AC2 DIP-560: two allies against a common enemy give one combat bonus', () => {
  const { state, ctx, units, tiles } = fixture();
  for (const a of [0, 1, 3]) pairOf(state, a, 2)!.status = 'war';
  for (const a of [1, 3]) pairOf(state, 0, a)!.alliance = { ...alliance };
  const command = { type: 'MeleeAttack', civ: 0, unit: units.A!, target: tiles.B! } as const;
  const parts = () =>
    predict(state, ctx, command)?.strength.attacker.parts.filter(
      ({ source }) => source?.kind === 'alliance',
    );
  expect(parts()).toMatchObject([{ value: 5 }]);
  pairOf(state, 1, 2)!.status = pairOf(state, 2, 3)!.status = 'peace';
  expect(parts()).toEqual([]);
});

test('WP-108c-AC1 DIP-550 DIP-555 DIP-570: progress and eureka ordering', () => {
  const { state, ctx, step } = fixture();
  const pair = pairOf(state, 0, 1)!;
  pair.alliance = { ...alliance, since: 60, level: 1, points: 190 };
  state.tech.civs[0]!.known.push('tech.writing');
  state.tech.civs[1]!.known.push('tech.archery');
  const progress = () => allianceLevel(state, ctx.rules, 0, 1);
  expect(progress()).toMatchObject({
    level: 1,
    points: 190,
    next: 200,
    perTurn: { total: 10 },
    turnsToNext: 2,
  });
  step(updateAttitude);
  expect(pair.alliance.points).toBe(190);
  state.meta.turn++;
  const events = step(updateAttitude);
  expect(
    events.filter(({ type }) => type === 'AllianceLevelUp' || type === 'EurekaTriggered'),
  ).toMatchObject([
    { type: 'AllianceLevelUp', level: 2 },
    { type: 'EurekaTriggered', civ: 0, cause: 'alliance', tech: 'tech.archery' },
    { type: 'EurekaTriggered', civ: 1, cause: 'alliance', tech: 'tech.writing' },
  ]);
});

test('WP-108c-AC3 DIP-560: trade starts at level one and territory vision starts at level two', () => {
  const { state, ctx } = fixture();
  const pair = pairOf(state, 0, 1)!;
  pair.alliance = { ...alliance, level: 1 };
  const effects = () => ctx.providedEffects!(state, ctx, { kind: 'civ', civ: 0 });
  expect(effects().map(({ effect }) => effect.kind)).toEqual(['tradeRoute.yield']);
  pair.alliance.level = 2;
  expect(effects()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        effect: expect.objectContaining({
          kind: 'vision.grant',
          params: { giver: 1, extent: 'territory' },
        }),
      }),
      expect.objectContaining({
        effect: expect.objectContaining({
          kind: 'tradeRoute.yield',
          params: expect.objectContaining({ partnerCiv: 1, amount: 20 }),
        }),
      }),
    ]),
  );
});

import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, legalCommands, validateCommand } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { patronagePrice } from '#rules/greatpeople/recruitment.ts';
import { canStillGetProphet } from '#rules/greatpeople/selectors.ts';
import greatpeople from '#rules/greatpeople/system.ts';
import { makeState } from '#tests/support/makeState.ts';

const scientist = 'gp.great_scientist';
const prophet = 'gp.great_prophet';
const euclid = 'person.euclid';
const hypatia = 'person.hypatia';

function fixture() {
  const f = makeState(['gAg.g.g.g.gB'], {
    seed: 'wp-134',
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 1, type: 'unit.settler' } },
  });
  const { state, ctx, units } = f;
  greatpeople.init(state, ctx);
  for (const [civ, unit] of [
    [0, units.A!],
    [1, units.B!],
  ] as const) {
    state.meta.activeCiv = civ;
    expect(applyCommand(state, { type: 'FoundCity', civ, unit }, ctx).ok).toBe(true);
  }
  state.meta.activeCiv = 0;
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 8, deliver: true });
  const settle = () => run((tx) => greatpeople.roundSteps.greatPeople(state, tx, {}));
  const snapshot = (civ: number) =>
    run((tx) => tx.emit({ type: 'CivTurnEnded', civ }, { civs: [civ], tiles: [], global: false }));
  return { ...f, run, settle, snapshot, gp: state.greatPeople };
}

test('WP-134-AC2 GP-300 GP-310: the priority rival blocks recruitment until it spends its points', () => {
  const { state, ctx, gp } = fixture();
  gp.points[0]![scientist] = 300;
  gp.points[1]![scientist] = 270;
  const command = { type: 'RecruitGreatPerson', civ: 1, person: hypatia } as const;
  state.meta.activeCiv = 1;
  expect(validateCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_GP_RIVAL_PRIORITY',
    params: { rival: 0 },
  });
  state.meta.activeCiv = 0;
  const result = applyCommand(state, { ...command, civ: 0, person: euclid }, ctx);
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'GreatPersonRecruited',
        person: euclid,
        method: 'points',
        unit: expect.any(Number),
      }),
    ]),
  });
  expect(gp.points[0]![scientist]).toBe(50);
  state.meta.activeCiv = 1;
  expect(legalCommands(state, 1, ctx)).toContainEqual(command);
  expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(gp.points[1]![scientist]).toBe(20);
});

test('WP-134-AC1 WP-134-AC3 GP-315 GP-320 GP-350 GP-360 GP-370: passes clear after a recruit but only the next turn can snapshot new eligibility', () => {
  const { state, ctx, gp, settle, snapshot } = fixture();
  gp.points[0]![scientist] = 260;
  for (const person of [euclid, hypatia] as const)
    expect(applyCommand(state, { type: 'PassGreatPerson', civ: 0, person }, ctx).ok).toBe(true);
  snapshot(0);
  settle();
  expect(gp.claimed[euclid]).toBeUndefined();
  snapshot(0);
  gp.points[1]![scientist] = 250;
  state.meta.activeCiv = 1;
  const result = applyCommand(state, { type: 'RecruitGreatPerson', civ: 1, person: euclid }, ctx);
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'GreatPersonAvailable', civ: 0, person: hypatia }),
    ]),
  });
  expect(gp.passed[0]).toEqual([]);
  settle();
  expect(gp.claimed[hypatia]).toBeUndefined();
  gp.points[1]![scientist] = 260;
  snapshot(0);
  snapshot(1);
  const rng = structuredClone(state.meta.rng.greatPeople);
  settle();
  expect(gp.claimed[hypatia]?.civ).toBe(fixtureWinner());
  expect(state.meta.rng.greatPeople).not.toEqual(rng);

  function fixtureWinner() {
    const other = fixture();
    other.gp.claimed[euclid] = gp.claimed[euclid]!;
    other.gp.offers[scientist] = [hypatia];
    other.gp.points[0]![scientist] = 260;
    other.gp.points[1]![scientist] = 260;
    other.snapshot(0);
    other.snapshot(1);
    other.settle();
    return other.gp.claimed[hypatia]?.civ;
  }
});

test('WP-134-AC4 GP-400 GP-410 GP-420: Oracle applies its Faith discount before the whole-unit floor', () => {
  const { state, ctx, gp, tiles } = fixture();
  const city = state.civs[0]!.capital!;
  state.wonders.built['won.oracle'] = { city, civ: 0, tile: tiles.A!, turn: 1 };
  gp.points[0]![scientist] = 184;
  state.civs[0]!.faith = 1500;
  expect(patronagePrice(state, ctx, 0, euclid, 'gold')).toEqual({ missing: 7, total: 1850 });
  expect(patronagePrice(state, ctx, 0, euclid, 'faith')).toEqual({ missing: 7, total: 970 });
  expect(
    applyCommand(
      state,
      { type: 'PatronizeGreatPerson', civ: 0, person: euclid, currency: 'faith' },
      ctx,
    ).ok,
  ).toBe(true);
  expect(state.civs[0]!.faith).toBe(530);
  expect(gp.points[0]![scientist]).toBe(4);
});

test('WP-134-AC5 GP-450 GP-460 GP-470: the last prophet reserve spends no points', () => {
  const { state, ctx, gp, settle } = fixture();
  state.meta.setup.religionLimit = 'onePerCiv';
  const fallback = ctx.providedEffects;
  ctx.providedEffects = (state, ctx, target) => [
    ...(fallback?.(state, ctx, target) ?? []),
    ...(target.kind === 'civ' && target.civ === 1
      ? [
          {
            effect: {
              kind: 'greatPerson.reserveLastProphet',
              scope: 'civ' as const,
              params: {},
              when: [],
            },
            source: { kind: 'civAbility' as const, id: 'fixture', civ: 1, city: null },
          },
        ]
      : []),
  ];
  gp.points[0]![prophet] = 230;
  gp.points[1]![prophet] = 60;
  expect(canStillGetProphet(state, ctx.rules, 1)).toBe(true);
  settle();
  expect(gp.prophetsClaimed).toBe(2);
  expect(state.religion.foundable).toEqual([0, 1]);
  expect(gp.points[1]![prophet]).toBe(60);
  expect(canStillGetProphet(state, ctx.rules, 1)).toBe(false);
});

test('WP-134-AC6 GP-500 GP-510: an unavailable class falls back in points and class order', () => {
  const { gp, run } = fixture();
  gp.points[0]![scientist] = 400;
  gp.points[0]!['gp.great_artist'] = 400;
  gp.offers['gp.great_general'] = [];
  run((tx) =>
    tx.emit(
      {
        type: 'EffectGranted',
        target: { kind: 'civ', civ: 0 },
        source: { kind: 'system', id: 'fixture', civ: 0, city: null },
        effect: {
          kind: 'grant',
          scope: 'civ',
          params: { greatPerson: { class: 'gp.great_general' } },
          when: [],
        },
      },
      { civs: [0], tiles: [], global: false },
    ),
  );
  expect(gp.claimed[euclid]?.civ).toBe(0);
  expect(gp.points[0]![scientist]).toBe(400);
});

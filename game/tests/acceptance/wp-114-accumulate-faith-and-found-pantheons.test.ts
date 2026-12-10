import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, cityYields, getBlockers, validateCommand } from '#rules/api.ts';
import { produceItems } from '#rules/cities/production.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import { canClaimProphet, maxReligions, openSlots, prophetCost } from '#rules/religion/prophets.ts';
import { processRound } from '#rules/turn/order.ts';
import type { District } from '#rules/districts/slice.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gSg.g.g.g.'], { units: { S: { owner: 0, type: 'unit.settler' } } });
  const { state, ctx, units } = f;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const run = (fn: (active: RulesContext<Ruleset>) => void) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 8, deliver: true });
  return { ...f, city, run };
}

test('WP-114-AC1 WP-114-AC2 WP-114-AC3 REL-010 REL-020 REL-030 REL-040 REL-100 REL-110 REL-120: faith unlocks a unique pantheon and grants a Builder at the capital', () => {
  const { state, ctx, city } = fixture();
  const civ = state.civs[0]!;
  const nonMajor = state.civs.find(({ kind }) => kind !== 'major')!;
  state.religion.pantheons[1] = 'bel.divine_spark';
  civ.faith = 195;
  const command = { type: 'FoundPantheon', civ: civ.id, belief: 'bel.fertility_rites' } as const;
  expect(validateCommand(state, { ...command, belief: 'bel.divine_spark' }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_REL_BELIEF_TAKEN',
  });
  expect(validateCommand(state, { ...command, belief: 'bel.tithe' }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_REL_BELIEF_CLASS',
  });
  expect(validateCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_REL_NOT_ENOUGH_FAITH',
  });
  const tick = () =>
    processRound(
      state,
      ctx,
      SYSTEMS,
      {
        yields: ROUND_STEPS.yields,
        faith: ROUND_STEPS.faith,
      },
      {},
    );
  expect(tick()).toContainEqual(
    expect.objectContaining({ type: 'PantheonAvailable', civ: civ.id }),
  );
  expect(nonMajor.faith).toBe(0);
  expect(getBlockers(state, civ.id, ctx)).toContainEqual({ kind: 'pantheon', hard: false });
  const repeated = processRound(state, ctx, SYSTEMS, { faith: ROUND_STEPS.faith }, {});
  expect(repeated).not.toContainEqual(expect.objectContaining({ type: 'PantheonAvailable' }));
  const result = applyCommand(state, command, ctx);
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.reason);
  expect(result.events.slice(0, 2)).toMatchObject([
    { type: 'UnitCreated', unitType: 'unit.builder', cause: 'ability', tile: city.tile },
    { type: 'PantheonFounded', belief: 'bel.fertility_rites' },
  ]);
  expect(civ.faith).toBe(5);
  expect(civ.buildersTrained).toBe(0);
  expect(getBlockers(state, civ.id, ctx)).not.toContainEqual({ kind: 'pantheon', hard: false });
  expect(validateCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_REL_PANTHEON_OWNED',
  });
});

test('WP-114-AC3 REL-110 UNIT-080: a Fertility Rites grant uses ring order when the capital slot is occupied', () => {
  const { state, ctx, units, tiles } = makeState(['gBg.g.', ' g.gSg.', 'g.gAg.'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.builder' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.units[units.B!]!.tile = tiles.S!;
  state.civs[0]!.faith = 200;
  const result = applyCommand(
    state,
    { type: 'FoundPantheon', civ: 0, belief: 'bel.fertility_rites' },
    ctx,
  );
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'UnitCreated', unitType: 'unit.builder', tile: tiles.A }),
    ]),
  });
});

test('WP-114-AC3 WP-114-AC4 REL-130 REL-140: city effects follow the owner and the previous pantheon persists', () => {
  const { state, ctx, city, run } = fixture();
  state.religion.pantheons[0] = 'bel.fertility_rites';
  state.religion.pantheons[1] = 'bel.divine_spark';
  const effects = () => ctx.providedEffects!(state, ctx, { kind: 'city', city: city.id });
  expect(effects()).toContainEqual(
    expect.objectContaining({
      source: { kind: 'pantheon', id: 'bel.fertility_rites', civ: 0, city: null },
      effect: expect.objectContaining({ kind: 'growth.pct', params: { pct: 10 } }),
    }),
  );
  run((active) => transferCity(state, active, city, 1, 'captured'));
  expect(
    effects()
      .filter(({ source }) => source.kind === 'pantheon')
      .map(({ source }) => source.id),
  ).toEqual(['bel.divine_spark']);
  expect(state.religion.pantheons[0]).toBe('bel.fertility_rites');
});

test('WP-114-AC3 REL-130: Earth Spirits adds faith only from eligible neighbours of an active Holy Site', () => {
  const { state, ctx, city } = fixture();
  const site: District = {
    ...state.districts.byTile[city.tile]!,
    tile: 1,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    buildings: [],
  };
  state.districts.byTile[site.tile] = site;
  state.map.tiles[0]!.terrain = 'ter.desert';
  state.map.tiles[2]!.terrain = 'ter.snow';
  state.map.tiles[2]!.relief = 'mountain';
  state.religion.pantheons[0] = 'bel.earth_spirits';
  const faith = () =>
    cityYields(state, ctx, city).faith.parts.filter(({ source }) => source?.kind === 'pantheon');
  expect(faith()).toMatchObject([{ value: 10, source: { id: 'bel.earth_spirits' } }]);
  site.pillaged = true;
  ctx.cache.rev++;
  expect(faith()).toEqual([]);
});

test('WP-114-AC3 REL-130: the Forge boosts eligible military units but not civilians or later-era units', () => {
  for (const [id, expected] of [
    ['unit.warrior', 125],
    ['unit.builder', 100],
    ['unit.crossbowman', 100],
  ] as const) {
    const { state, city, run } = fixture();
    if (id === 'unit.crossbowman')
      state.tech.civs[city.owner] = {
        known: ['tech.machinery'],
        queue: [],
        progress: {},
        boosted: {},
        overflow: 0,
        futureTechs: 0,
        lifetime: 0,
        lastScience: 0,
      };
    state.religion.pantheons[0] = 'bel.god_of_the_forge';
    city.queue = [{ kind: 'unit', id }];
    run((active) => produceItems(state, active, { production: { [city.id]: 100 } }));
    expect(city.progress[`unit:${id}`]).toBe(expected);
  }
});

test('WP-114-AC4 WP-114-AC5 WP-114-AC6 REL-200 REL-210 REL-220 REL-230 REL-260 REL-290: prophet claim fixtures reserve slots and apply cutoff without converting points', () => {
  const { state, ctx, run } = fixture();
  const { rules } = ctx;
  const majors = state.meta.setup.players.length;
  expect(maxReligions(state, rules)).toBe(1 + Math.floor(majors / 2));
  state.meta.setup.religionLimit = 'onePerCiv';
  expect(maxReligions(state, rules)).toBe(majors);
  state.greatPeople.points[0] = { 'gp.great_prophet': 300 };
  expect(prophetCost(state, rules)).toBe(20);
  expect(canClaimProphet(state, rules, 0)).toBe(true);
  state.greatPeople.prophetsClaimed = 1;
  const events = run((active) =>
    active.emit(
      {
        type: 'GreatPersonRecruited',
        civ: 0,
        person: 'person.confucius',
        unit: null,
        method: 'points',
      },
      { civs: [0], tiles: [], global: false },
    ),
  );
  expect(events).toContainEqual(expect.objectContaining({ type: 'ReligionFoundable', civ: 0 }));
  expect(state.religion.foundable).toEqual([0]);
  expect(prophetCost(state, rules)).toBe(45);
  expect(canClaimProphet(state, rules, 0)).toBe(false);
  expect(canClaimProphet(state, rules, 1)).toBe(true);
  state.eras.world = 'era.industrial';
  expect(canClaimProphet(state, rules, 1)).toBe(false);
  expect(state.greatPeople.points[0]?.['gp.great_prophet']).toBe(300);
  state.civs[0]!.alive = false;
  run((active) =>
    active.emit(
      { type: 'CivEliminated', civ: 0, by: 1 },
      { civs: [0, 1], tiles: [], global: true },
    ),
  );
  expect(state.religion.foundable).toEqual([]);
  expect(openSlots(state, rules)).toBe(majors - 1);
});

import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, getBlockers, legalCommands, validateCommand } from '#rules/api.ts';
import { cityYields } from '#rules/cities/economy.ts';
import type { District } from '#rules/districts/slice.ts';
import { goldPrice, produceItems } from '#rules/cities/production.ts';
import { cityAttackStrength } from '#rules/combat/math.ts';
import { transact } from '#rules/engine/transaction.ts';
import { ageResult, initialEra, thresholds } from '#rules/eras/ages.ts';
import { ageLoyaltyPct, projectedAge } from '#rules/eras/selectors.ts';
import { advanceWorldEra } from '#rules/eras/world.ts';
import { boostTech } from '#rules/tech/eurekas.ts';
import { techRow } from '#rules/tech/selectors.ts';
import { canPlunderTrader } from '#rules/trade/lifecycle.ts';
import { routeYields } from '#rules/trade/yields.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { Ruleset } from '#data/ruleset.ts';

function fixture() {
  const f = makeState(['gS~H~.gBg.gTgWg.'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      T: { owner: 0, type: 'unit.trader' },
      W: { owner: 0, type: 'unit.warrior' },
      B: { owner: 0, type: 'unit.builder' },
    },
  });
  const { state, ctx, units } = f;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx)).toMatchObject({
    ok: true,
  });
  const city = state.cities[state.civs[0]!.capital!]!;
  const data = (state.eras.civs[0] = initialEra(ctx.rules));
  const run = (fn: (active: RulesContext<Ruleset>) => void) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 8, deliver: true });
  return { ...f, city, data, run };
}

test('WP-103-AC1 WP-103-AC2 WP-103-AC3 ERA-300 ERA-310 ERA-320 ERA-330 ERA-340 ERA-350 ERA-400 ERA-410: age thresholds, carry and loyalty effects', () => {
  const { state, ctx, data } = fixture();
  expect(data).toMatchObject({ age: 'normal', darkBelow: 11, goldenAt: 23 });
  Object.assign(data, thresholds(ctx.rules, 'era.classical', 'normal', 6));
  expect(data).toMatchObject({ darkBelow: 13, goldenAt: 22 });
  for (const [score, age, carry] of [
    [12, 'dark', 0],
    [13, 'normal', 0],
    [22, 'golden', 0],
    [31, 'golden', 4],
    [40, 'golden', 5],
  ] as const) {
    data.score = score;
    expect(ageResult(ctx.rules, data)).toEqual({ age, carry });
    expect(projectedAge(state, ctx, 0)).toBe(age);
  }
  for (const [age, pct] of [
    ['normal', 100],
    ['dark', 50],
    ['golden', 150],
    ['heroic', 150],
  ] as const) {
    data.age = age;
    expect(ageLoyaltyPct(state, ctx, 0)).toBe(pct);
    const effects = ctx.providedEffects!(state, ctx, { kind: 'civ', civ: 0 });
    if (age === 'normal') expect(effects).toEqual([]);
    else
      expect(effects).toMatchObject([
        {
          source: { kind: 'age', id: age },
          effect: { kind: 'loyalty.pressurePct', params: { pct: pct - 100 } },
        },
      ]);
  }
  expect(ageResult(ctx.rules, { ...data, age: 'dark' })).toEqual({ age: 'heroic', carry: 5 });
});

test('WP-103-AC4 WP-103-AC5 ERA-420 ERA-430 ERA-500 ERA-510 ERA-520 ERA-530 ERA-540: Modern picks and hard blocker validate in canonical order', () => {
  const { state, ctx, data, run } = fixture();
  expect(ctx.rules.order.ded).toHaveLength(4);
  state.eras.world = 'era.industrial';
  state.eras.countdown = { era: 'era.modern', startsTurn: state.meta.turn + 1 };
  data.age = 'dark';
  data.score = 23;
  data.dedications = ['ded.to_arms'];
  run((active) => advanceWorldEra(state, active));
  expect(data).toMatchObject({
    age: 'heroic',
    darkBelow: null,
    goldenAt: null,
    dedicationChoice: 2,
    dedications: [],
  });
  expect(projectedAge(state, ctx, 0)).toBeNull();
  expect(getBlockers(state, 0, ctx)).toContainEqual({ kind: 'dedication', hard: true });
  expect(validateCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TURN_BLOCKED',
  });
  expect(
    legalCommands(state, 0, ctx).filter(({ type }) => type === 'ChooseDedication'),
  ).toHaveLength(6);
  for (const [dedications, reason] of [
    [['ded.to_arms'], 'COUNT'],
    [['ded.to_arms', 'ded.unknown'], 'UNKNOWN'],
    [['ded.unknown', 'ded.unknown'], 'UNKNOWN'],
    [['ded.to_arms', 'ded.to_arms'], 'DUPLICATE'],
  ] as const) {
    expect(
      applyCommand(state, { type: 'ChooseDedication', civ: 0, dedications: [...dedications] }, ctx),
    ).toMatchObject({ ok: false, reason: `ERR_DEDICATION_${reason}` });
    expect(data.dedicationChoice).toBe(2);
  }
  const pick = {
    type: 'ChooseDedication',
    civ: 0,
    dedications: ['ded.to_arms', 'ded.free_inquiry'],
  } as const;
  const choose = () => applyCommand(state, { ...pick, dedications: [...pick.dedications] }, ctx);
  expect(choose()).toMatchObject({
    ok: true,
    events: [{ type: 'DedicationChosen', dedications: ['ded.free_inquiry', 'ded.to_arms'] }],
  });
  expect(getBlockers(state, 0, ctx)).not.toContainEqual({ kind: 'dedication', hard: true });
  expect(choose()).toMatchObject({ ok: false, reason: 'ERR_DEDICATION_NOT_PENDING' });
});

test('WP-103-AC5 ERA-550 CITY-700 CITY-710: Monumentality discounts both currencies and grants Builder moves', () => {
  const { state, ctx, city, data, units, run } = fixture();
  city.population = 3;
  state.civs[0]!.settlersTrained = 2;
  state.civs[0]!.faith = 5000;
  state.eras.world = 'era.classical';
  data.age = 'golden';
  data.dedicationChoice = 1;
  const builder = state.units[units.B!]!;
  expect(builder).toMatchObject({ maxMoves: 8, moves: 8 });
  expect(
    applyCommand(
      state,
      { type: 'ChooseDedication', civ: 0, dedications: ['ded.monumentality'] },
      ctx,
    ),
  ).toMatchObject({ ok: true });
  expect(builder).toMatchObject({ maxMoves: 12, moves: 12 });
  const item = { kind: 'unit', id: 'unit.settler' } as const;
  expect(goldPrice(state, ctx.rules, city, item, ctx)).toBe(3680);
  const buy = { type: 'PurchaseItem', civ: 0, city: city.id, item, currency: 'faith' } as const;
  expect(legalCommands(state, 0, ctx)).toContainEqual(buy);
  expect(applyCommand(state, buy, ctx)).toMatchObject({ ok: true });
  expect(state.civs[0]!.faith).toBe(3160);
  Object.values(state.units).find(({ type }) => type === 'unit.settler')!.tile = 4;
  data.score = data.darkBelow!;
  state.eras.countdown = { era: 'era.medieval', startsTurn: state.meta.turn + 1 };
  run((active) => advanceWorldEra(state, active));
  expect(data.age).toBe('normal');
  expect(builder).toMatchObject({ maxMoves: 8, moves: 8 });
  expect(validateCommand(state, buy, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_PURCHASE_CURRENCY',
  });
});

test('WP-103-AC6 ERA-560: Free Inquiry strengthens new eurekas and active gold adjacency only', () => {
  const { state, ctx, city, data, run, tiles } = fixture();
  const tile = tiles.H!;
  const harbor: District = {
    city: city.id,
    tile,
    type: 'dist.harbor',
    builtAs: 'dist.harbor',
    complete: true,
    pillaged: false,
    cost: 750,
    progress: 750,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  state.districts.byTile[tile] = harbor;
  state.tech.civs[0] = {
    known: [],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const boost = (id: 'tech.sailing' | 'tech.astrology') =>
    run((active) => boostTech(state, active, 0, techRow(ctx.rules, id)!, 'trigger'));
  boost('tech.sailing');
  data.age = 'golden';
  data.dedications = ['ded.free_inquiry'];
  boost('tech.astrology');
  expect(state.tech.civs[0]!.boosted).toMatchObject({ 'tech.sailing': 30, 'tech.astrology': 40 });
  const yields = cityYields(state, ctx, city);
  const adjacency = yields.gold.parts.find(({ label }) => label === 'dist.harbor')!.value;
  expect(adjacency).toBeGreaterThan(0);
  expect(yields.science.parts).toContainEqual(
    expect.objectContaining({
      value: adjacency,
      source: expect.objectContaining({ kind: 'dedication', id: 'ded.free_inquiry' }),
    }),
  );
  harbor.pillaged = true;
  expect(
    cityYields(state, ctx, city).science.parts.some(({ source }) => source?.kind === 'dedication'),
  ).toBe(false);
});

test('WP-103-AC6 ERA-570 ERA-580: Coinage consumes specialty districts and To Arms boosts military production and city attack', () => {
  const { state, ctx, city, data, run, units } = fixture();
  const destination = { ...city, id: city.id + 1, owner: 1, tile: 7 };
  state.cities[destination.id] = destination;
  for (const [tile, type, pillaged] of [
    [4, 'dist.campus', false],
    [5, 'dist.commercial_hub', false],
    [6, 'dist.harbor', true],
  ] as const)
    state.districts.byTile[tile] = {
      city: destination.id,
      tile,
      type,
      builtAs: type,
      complete: true,
      pillaged,
      cost: 750,
      progress: 750,
      hp: 0,
      strikeTurn: null,
      buildings: [],
    };
  const trade = {
    id: 1,
    trader: units.T!,
    owner: 0,
    origin: city.id,
    destination: destination.id,
    path: [],
    started: 1,
    lockedUntil: 1,
    pathPos: 0,
    dir: 1,
  } as const;
  const route = { ...trade, path: [] };
  data.age = 'heroic';
  data.dedications = ['ded.reform_the_coinage', 'ded.to_arms'];
  const parts = routeYields(state, ctx, route).gold.parts;
  expect(parts).toContainEqual(
    expect.objectContaining({ label: 'ded.reform_the_coinage', value: 40 }),
  );
  const trader = state.units[units.T!]!;
  expect(canPlunderTrader(state, ctx, trader, 3)).toBe(false);
  city.queue = [{ kind: 'unit', id: 'unit.warrior' }];
  run((active) => produceItems(state, active, { production: { [city.id]: 100 } }));
  expect(city.progress['unit:unit.warrior']).toBe(115);
  expect(cityAttackStrength(state, ctx, state.units[units.W!]!)).toMatchObject([{ value: 5 }]);
  data.dedicationChoice = 2;
  expect(
    routeYields(state, ctx, route).gold.parts.some(
      ({ label }) => label === 'ded.reform_the_coinage',
    ),
  ).toBe(false);
  expect(canPlunderTrader(state, ctx, trader, 3)).toBe(true);
  expect(cityAttackStrength(state, ctx, state.units[units.W!]!)).toEqual([]);
});

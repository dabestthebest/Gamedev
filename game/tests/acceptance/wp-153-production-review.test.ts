import { expect, test } from 'vitest';
import { planCityProduction } from '#ai/civicEconomy.ts';
import { initialMemory } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand, goldBalance } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const rules = loadRuleset();

function productionFixture(seed: string, defended = false) {
  const { state, ctx, tiles, units } = makeState(['gSgPgHm.g.'], {
    rules,
    seed,
    turn: 30,
    activeCiv: 1,
    units: {
      S: [
        { owner: 1, type: 'unit.settler' },
        ...(defended ? ([{ owner: 1, type: 'unit.warrior' }] as const) : []),
      ],
    },
  });
  const civ = 1;
  state.meta.setup.difficulty = 'diff.chieftain';
  expect(applyCommand(state, { type: 'FoundCity', civ, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[civ]!.capital!]!;
  city.population = 4;
  state.districts.byTile[tiles.P!] = {
    ...state.districts.byTile[city.tile]!,
    tile: tiles.P!,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
  };
  state.tech.civs[civ] = {
    known: ['tech.writing', 'tech.astrology'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  city.progress['building:bld.library'] = Number(rules.records['bld.library']!.cost) - 10;
  const attempted: Command[] = [];
  const plan = (plans = {}) =>
    planCityProduction(
      state,
      ctx,
      [city],
      plans,
      'science',
      (command) => {
        if (!command) return false;
        attempted.push(command);
        return applyCommand(state, command, ctx).ok;
      },
      1,
    );
  return { state, ctx, civ, city, tile: tiles.H!, plan, attempted };
}

test('WP-153-AC2 AI-930: an unaffordable planned district does not enter the Chieftain draw', () => {
  for (const gold of [0, 1000]) {
    const { state, civ, city, tile, plan, attempted } = productionFixture('draw-0', true);
    state.civs[civ]!.gold = gold;
    plan({ [city.id]: { [tile]: 'dist.holy_site' } });
    expect(attempted.some(({ type }) => type === 'PurchaseTile')).toBe(gold > 0);
    expect(city.queue[0]).toEqual(
      gold > 0
        ? { kind: 'district', id: 'dist.holy_site', tile }
        : { kind: 'building', id: 'bld.monument' },
    );
  }
});

test('WP-153-AC2 AI-310 AI-930: rank a needed Warrior with the Library and Builder', () => {
  const { state, city, plan } = productionFixture('draw-3');
  state.districts.byTile[city.tile]!.buildings.push({
    id: 'bld.monument',
    builtAs: 'bld.monument',
    pillaged: false,
    turn: state.meta.turn,
  });
  plan();
  expect(city.queue[0]).toEqual({ kind: 'unit', id: 'unit.warrior' });
});

function reinforcementFixture(defending = false, fixtureRules = rules) {
  const civ = 1;
  const { state, ctx, tiles, units } = makeState(['gAgIg.g.g.gBg.'], {
    rules: fixtureRules,
    turn: 30,
    activeCiv: civ,
    units: {
      A: [
        { owner: civ, type: 'unit.settler' },
        ...(defending ? ([{ owner: civ, type: 'unit.warrior' }] as const) : []),
      ],
      B: [
        { owner: civ, type: 'unit.settler' },
        ...(defending ? ([{ owner: civ, type: 'unit.warrior' }] as const) : []),
      ],
      ...(defending && {
        I: { owner: civ, type: 'unit.warrior' as const },
      }),
    },
    tiles: { I: { resource: 'res.iron', improvement: 'imp.mine', relief: 'hills' } },
  });
  state.tech.civs[civ] = {
    known: ['tech.bronze_working', 'tech.iron_working'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  for (const unit of [units.A!, units.B!])
    expect(applyCommand(state, { type: 'FoundCity', civ, unit }, ctx).ok).toBe(true);
  const cities = Object.values(state.cities);
  state.map.tiles[tiles.I!]!.owner = civ;
  const plan = () =>
    planCityProduction(
      state,
      ctx,
      cities,
      {},
      'science',
      (command) => !!command && applyCommand(state, command, ctx).ok,
    );
  return { state, ctx, cities, civ, plan };
}

test('WP-153-AC2 AI-310: two city queues cannot reserve the same Iron slot', () => {
  const { state, cities, plan } = reinforcementFixture();
  state.meta.strategicSlotsPerSource = 1;
  for (const city of cities) city.overflow = 1000;
  plan();
  expect(
    cities
      .map(({ queue }) => queue[0])
      .filter((item) => item?.kind === 'unit' && item.id === 'unit.swordsman'),
  ).toHaveLength(1);
});

test('WP-153-AC2 AI-310: defend recruits beyond the peacetime target', () => {
  const { state, ctx, cities, civ, plan } = reinforcementFixture(true);
  state.ai[civ] = { ...initialMemory(state.meta.turn), posture: 'defend' };
  const { landMilitary, militaryTarget } = aiView(state, civ, ctx).automation;
  expect(landMilitary()).toHaveLength(militaryTarget());
  expect(militaryTarget(1)).toBe(militaryTarget(0) + 1);
  for (const city of cities) city.overflow = 1000;
  plan();
  expect(cities[0]!.queue[0]).toEqual({ kind: 'unit', id: 'unit.swordsman' });
});

test('WP-153-AC2 AI-310: queued reinforcements reserve the shared upkeep surplus', () => {
  const upkeep = 40;
  const expensiveArmy = {
    ...rules,
    records: {
      ...rules.records,
      'unit.swordsman': { ...rules.records['unit.swordsman']!, upkeep },
    },
  };
  const { state, ctx, cities, civ, plan } = reinforcementFixture(false, expensiveArmy);
  expect(goldBalance(state, ctx, civ).total).toBeGreaterThanOrEqual(upkeep);
  expect(goldBalance(state, ctx, civ).total).toBeLessThan(2 * upkeep);
  for (const city of cities) city.overflow = 1000;
  plan();
  expect(
    cities
      .map(({ queue }) => queue[0])
      .filter((item) => item?.kind === 'unit' && item.id === 'unit.swordsman'),
  ).toHaveLength(1);
});

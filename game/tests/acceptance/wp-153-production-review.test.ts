import { expect, test } from 'vitest';
import { planCityProduction } from '#ai/civicEconomy.ts';
import { applyCommand } from '#rules/api.ts';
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

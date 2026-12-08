import { expect, test } from 'vitest';
import { stepCost, tileYield } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { CivTech } from '#rules/tech/slice.ts';

function technology(...known: CivTech['known']): CivTech {
  return {
    known,
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
}

test('WP-014-AC1 WP-014-AC2 WP-014-AC3 TILE-200 TILE-220 TILE-230 TILE-240 TILE-250 TILE-260: yield uses viewer knowledge and pillage suppresses only the improvement', () => {
  const { state, ctx } = makeState(['gT'], { owner: { T: 1 } });
  Object.assign(state.map.tiles[0]!, {
    relief: 'hills',
    resource: 'res.iron',
    improvement: 'imp.mine',
  });
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      'imp.mine': { yields: { production: 10 } },
      'res.iron': { yields: { science: 10 }, revealTech: 'tech.bronze_working' },
    },
  };
  state.tech.civs[1] = technology('tech.bronze_working');
  const yields = (civ: number) => tileYield(state, { ...ctx, rules }, 0, civ);
  expect(yields(1)).toMatchObject({
    food: { total: 20 },
    production: { total: 20 },
    science: { total: 10 },
  });
  expect(yields(0)).toMatchObject({
    food: { total: 20 },
    production: { total: 20 },
    science: { total: 0 },
  });
  state.map.tiles[0]!.pillaged = true;
  expect(yields(1)).toMatchObject({ production: { total: 10 }, science: { total: 10 } });
});

test('WP-014-AC4 WP-014-AC5 WP-014-AC6 TILE-300 TILE-310 TILE-320 TILE-330 TILE-340 TILE-350 TILE-360 TILE-370: exact cost parts for terrain, roads, promotions and water', () => {
  const { state, ctx, tiles, units } = makeState(['gUgT'], {
    units: { U: { owner: 0, type: 'unit.warrior' } },
    tiles: { T: { relief: 'hills', feature: 'feat.woods' } },
  });
  const { U: from, T: to } = tiles;
  const unit = state.units[units.U!]!;
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      'tech.classical_fixture': { era: 'era.classical' },
      'promo.alpine': {
        effects: [
          { kind: 'moves.ignoreTerrain', scope: 'units', when: [], params: { what: 'hills' } },
        ],
      },
      'promo.ranger': {
        effects: [
          { kind: 'moves.ignoreTerrain', scope: 'units', when: [], params: { what: 'woods' } },
        ],
      },
    },
  };
  const cost = () => stepCost(state, { ...ctx, rules }, unit.id, from!, to!);
  expect(cost()?.parts.map(({ value }) => value)).toEqual([4, 4, 4]);
  unit.promotions = ['promo.alpine'];
  expect(cost()?.parts.map(({ value, label }) => [value, label])).toEqual([
    [4, 'move.base'],
    [0, 'promo.alpine'],
    [4, 'move.feature'],
  ]);
  unit.promotions = ['promo.ranger'];
  expect(cost()?.parts.map(({ value }) => value)).toEqual([4, 4, 0]);
  unit.promotions = [];
  const a = state.map.tiles[from!]!;
  const b = state.map.tiles[to!]!;
  a.rivers = 1;
  b.rivers = 8;
  a.road = b.road = true;
  expect(cost()?.total).toBe(12);
  state.tech.civs[0] = technology('tech.classical_fixture');
  expect(cost()?.total).toBe(4);
  state.civs[0]!.kind = 'cityState';
  state.eras.world = 'era.renaissance';
  expect(cost()).toMatchObject({
    unit: 'Q4',
    total: 2,
    parts: [{ label: 'move.road.3', value: 2 }],
  });
  a.terrain = b.terrain = 'ter.coast';
  b.relief = 'flat';
  unit.embarked = true;
  expect(cost()?.total).toBe(4);
  b.feature = 'feat.ice';
  expect(cost()).toBeNull();
});

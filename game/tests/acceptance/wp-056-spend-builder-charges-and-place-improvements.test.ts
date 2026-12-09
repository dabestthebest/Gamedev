import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, checkInvariants, hashState, legalCommands } from '#rules/api.ts';
import type { ActiveEffect } from '#rules/effects/types.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { tileYield } from '#rules/tiles/selectors.ts';
import { placeImprovement } from '#rules/tiles/improvements.ts';
import { removeImprovement } from '#rules/tiles/sites.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

function setup(resources: ReturnType<typeof testRuleset>['records'] = {}) {
  const rules = testRuleset();
  const { state, ctx, units, tiles } = makeState(['gSgB'], {
    rules: { ...rules, records: { ...rules.records, ...resources } },
    units: { S: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.builder' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const tile = tiles.B!;
  const unit = state.units[units.B!]!;
  const target = state.map.tiles[tile]!;
  const action = (improvement: 'imp.farm' | 'imp.mine') =>
    ({ type: 'BuildImprovement', civ: 0, unit: unit.id, improvement }) as const;
  return { state, ctx, tile, unit, target, action };
}

test('WP-056-AC1 WP-056-AC6 WP-056-AC7 TILE-640 TILE-650 TILE-660 TILE-670: building a Farm spends movement and one charge; the last charge removes the Builder after tile events', () => {
  const { state, ctx, tile, unit, target, action } = setup();
  unit.charges = 2;
  unit.order = { kind: 'goto', target: tile, path: [] };
  const command = action('imp.farm');
  expect(legalCommands(state, 0, ctx)).toContainEqual(command);
  expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(target.improvement).toBe('imp.farm');
  expect(unit).toMatchObject({ moves: 0, charges: 1, order: null });
  expect(tileYield(state, ctx, tile, 0).food.total).toBe(30);
  expect(applyCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TILES_NO_MOVES',
  });
  unit.moves = unit.maxMoves;
  expect(applyCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TILES_ALREADY_BUILT',
  });

  target.improvement = 'imp.mine';
  target.pillaged = true;
  const result = applyCommand(state, command, ctx);
  if (!result.ok) throw new Error(result.reason);
  expect(result.events.slice(0, 3)).toMatchObject([
    { type: 'ImprovementBuilt', tile, improvement: 'imp.farm', unit: unit.id },
    { type: 'TileChanged', tile, fields: ['improvement', 'pillaged'] },
    { type: 'UnitRemoved', unit: unit.id, cause: 'consumed' },
  ]);
  expect(target).toMatchObject({ improvement: 'imp.farm', pillaged: false });
  expect(state.units[unit.id]).toBeUndefined();
});

test('WP-056-AC1 WP-056-AC2 TILE-510 TILE-520 TILE-530: blocked improvements leave the unit and tile unchanged', () => {
  const { state, ctx, tile, unit, target, action } = setup({
    'res.wheat': { class: 'bonus', revealTech: null, landImprovement: 'imp.farm' },
  });
  const rejects = (command: ReturnType<typeof action>, reason: string, params = {}) => {
    const before = hashState(state);
    expect(applyCommand(state, command, ctx)).toMatchObject({ ok: false, reason, params });
    expect(hashState(state)).toBe(before);
  };
  target.relief = 'hills';
  target.feature = 'feat.woods';
  rejects(action('imp.mine'), 'ERR_TILES_TECH_REQUIRED', { tech: 'tech.mining' });
  state.tech.civs[0] = {
    known: ['tech.mining'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  rejects(action('imp.mine'), 'ERR_TILES_FEATURE_BLOCKS', { feature: 'feat.woods', yield: 200 });
  target.relief = 'flat';
  target.feature = null;
  state.world.villages.push(tile);
  rejects(action('imp.farm'), 'ERR_TILES_TILE_UNAVAILABLE');
  state.world.villages.pop();
  target.resource = 'res.wheat';
  rejects(action('imp.mine'), 'ERR_TILES_RESOURCE_NEEDS', { improvement: 'imp.farm' });
  expect(unit.charges).toBe(3);
});

test('WP-056-AC2 TILE-410 TILE-510 TILE-575: hidden Niter does not prevent a Farm', () => {
  const niter = 'res.niter';
  const fixtures: ReturnType<typeof testRuleset>['records'][] = [
    {},
    { [niter]: { class: 'strategic', revealTech: 'tech.machinery', landImprovement: 'imp.mine' } },
  ];
  for (const resources of fixtures) {
    const { state, ctx, target, action, unit } = setup(resources);
    state.tech.civs[0] = {
      known: ['tech.mining'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    target.terrain = 'ter.plains';
    target.resource = niter;
    const before = hashState(state);
    expect(applyCommand(state, action('imp.mine'), ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_TILES_INVALID_TERRAIN',
    });
    expect(hashState(state)).toBe(before);
    expect(applyCommand(state, action('imp.farm'), ctx).ok).toBe(true);
    expect(target).toMatchObject({ improvement: 'imp.farm', resource: niter });

    if (resources[niter]) {
      state.tech.civs[0]!.known.push('tech.machinery');
      expect(target.improvement).toBe('imp.farm');
      unit.moves = unit.maxMoves;
      expect(applyCommand(state, action('imp.mine'), ctx).ok).toBe(true);
      expect(target.improvement).toBe('imp.mine');
    }
  }
});

test('WP-056-AC3 WP-056-AC4 TILE-565 TILE-570: direct placement clears blocking woods and removal preserves the road', () => {
  const { state, ctx, tile, target } = setup();
  target.road = true;
  target.feature = 'feat.woods';
  expect(placeImprovement(state, ctx, tile, 0, 'imp.farm', false)).toEqual([
    'feature',
    'improvement',
    'pillaged',
  ]);
  expect(target).toMatchObject({ feature: null, improvement: 'imp.farm', road: true });
  target.pillaged = true;
  expect(removeImprovement(state, tile)).toEqual(['improvement', 'pillaged']);
  expect(target).toMatchObject({ improvement: null, pillaged: false, road: true });
});

test('WP-056-AC4 TILE-500 TILE-590: world objects cannot occupy the improvement slot', () => {
  const { state, ctx, target } = setup({
    'imp.tribal_village': { buildable: false },
  });
  target.improvement = 'imp.tribal_village';
  expect(checkInvariants(state, ctx)).toEqual([
    expect.objectContaining({ system: 'tiles', code: 'improvement' }),
  ]);
});

test('WP-056-AC5 TILE-610 TILE-615: the one-shot grant tops up existing Builders and ongoing charges apply to new ones', () => {
  const { state, ctx, unit } = setup();
  const civ = state.civs[0]!;
  const city = state.cities[civ.capital!]!;
  unit.charges = 2;
  civ.gold = 1600;
  const source = { kind: 'wonder', id: 'won.pyramids', civ: 0, city: city.id } as const;
  const ongoing: ActiveEffect = {
    source,
    effect: {
      kind: 'charges.flat',
      scope: 'civ',
      params: { unitType: 'unit.builder', amount: 1 },
      when: [],
    },
  };
  const active: typeof ctx = {
    ...ctx,
    providedEffects: (_state, _ctx, target) =>
      target.kind === 'civ' && target.civ === 0 ? [ongoing] : [],
  };
  expect(unit.charges).toBe(2);
  transact(
    state,
    active,
    SYSTEMS,
    (tx) => {
      tx.emit(
        {
          type: 'EffectGranted',
          target: { kind: 'civ', civ: 0 },
          source,
          effect: { kind: 'builderCharges', scope: 'civ', params: { amount: 1 }, when: [] },
        },
        { tiles: [], civs: [0], global: false },
      );
    },
    { logged: new Set(), depthMax: 4, deliver: true },
  );
  expect(unit.charges).toBe(3);
  expect(
    applyCommand(
      state,
      {
        type: 'PurchaseItem',
        civ: 0,
        city: city.id,
        item: { kind: 'unit', id: 'unit.builder' },
        currency: 'gold',
      },
      active,
    ).ok,
  ).toBe(true);
  expect(
    Object.values(state.units)
      .filter(({ type }) => type === 'unit.builder')
      .map(({ charges }) => charges),
  ).toEqual([3, 4]);
  expect(initialCharges(state, active, 0, 'unit.legion', 9)).toBe(1);
  expect(initialCharges(state, active, 1, 'unit.builder', 3)).toBe(3);
  expect(checkInvariants(state, active)).toEqual([]);
});

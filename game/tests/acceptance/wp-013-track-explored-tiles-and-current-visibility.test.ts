import { expect, test } from 'vitest';
import { applyCommand, checkInvariants, hashState } from '#rules/api.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialVisibility, refreshSeenTile, revealTiles } from '#rules/visibility/memory.ts';
import {
  fogState,
  isExplored,
  isVisible,
  seenTile,
  visibleTiles,
} from '#rules/visibility/selectors.ts';
import { lineOfSight } from '#rules/visibility/sight.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-013-AC3 MAP-950 MAP-955: fog stores city marker fields only on the City Center', () => {
  const { state, ctx, tiles, units } = makeState(['gCgTg.'], {
    units: { C: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  city.customName = 'Test Capital';
  transact(state, ctx, SYSTEMS, (active) => revealTiles(state, active, 1, [tiles.C!, tiles.T!]), {
    logged: new Set<never>(),
    depthMax: 8,
    deliver: true,
  });
  expect(fogState(state, ctx, 1, tiles.C!)).toBe('fogged');
  expect(fogState(state, ctx, 1, tiles.T!)).toBe('fogged');
  expect(seenTile(state, 1, tiles.C!)).toMatchObject({
    city: city.id,
    cityCustomName: 'Test Capital',
    cityPopulation: 1,
    cityCapital: true,
  });
  expect(seenTile(state, 1, tiles.T!)).toMatchObject({
    city: city.id,
    owner: 0,
    cityNameKey: null,
    cityCustomName: null,
    cityPopulation: null,
    cityCapital: false,
    cityWalls: false,
    cityIndustrial: false,
  });
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test('WP-013-AC1 WP-013-AC2 MAP-910 MAP-920 MAP-930 MAP-940: woods block flat sight, a taller tile is visible beyond the normal radius', () => {
  const { state, ctx, tiles } = makeState(['gUgWgFgMg.'], {
    units: { U: { owner: 0, type: 'unit.warrior' } },
    tiles: { W: { feature: 'feat.woods' }, M: { relief: 'mountain' } },
    owner: { M: 1 },
  });
  expect([...lineOfSight(state, tiles.U!, 2)]).toEqual([tiles.U, tiles.W]);
  state.map.tiles[tiles.U!]!.relief = 'hills';
  initialVisibility(state, ctx);
  expect([...ctx.cache.visible.get(0)!]).toEqual([tiles.U, tiles.W, tiles.F, tiles.M]);
  expect(ctx.cache.visible.get(1)).toEqual(new Set([tiles.M, tiles.F, 4]));
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test('WP-013-AC3 MAP-950 MAP-955 MAP-960 MAP-970: movement refresh snapshots a farm on losing sight, not after a remote change', () => {
  const { state, ctx, tiles, units } = makeState(['gUgFg.g.g.g.gX'], {
    units: { U: { owner: 0, type: 'unit.warrior' } },
    tiles: { F: { improvement: 'imp.farm' } },
    owner: { F: 1 },
    turn: 10,
  });
  initialVisibility(state, ctx);
  const options = { logged: new Set<never>(), depthMax: 8, deliver: true };
  expect(fogState(state, ctx, 0, tiles.F!)).toBe('visible');
  state.meta.turn = 11;
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    () => {
      state.units[units.U!]!.tile = tiles.X!;
    },
    options,
  );
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'VisibilityChanged', civ: 0, seenBy: [0] }),
  );
  state.meta.turn = 12;
  state.map.tiles[tiles.F!]!.pillaged = true;
  expect(fogState(state, ctx, 0, tiles.F!)).toBe('fogged');
  expect(state.civs[0]!.seen[tiles.F!]).toMatchObject({
    turn: 11,
    improvement: 'imp.farm',
    pillaged: false,
  });
  state.meta.turn = 14;
  transact(
    state,
    ctx,
    SYSTEMS,
    () => {
      state.units[units.U!]!.tile = tiles.U!;
    },
    options,
  );
  expect(fogState(state, ctx, 0, tiles.F!)).toBe('visible');
  expect(state.civs[0]!.seen[tiles.F!]).toBeUndefined();
  expect(state.map.tiles[tiles.F!]!.pillaged).toBe(true);
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test('WP-013-AC4 WP-013-AC5 WP-013-AC6 MAP-980 MAP-985 MAP-990: targeted reveal is sorted, atomic, repeatable and does not add sight', () => {
  function run() {
    const { state, ctx } = makeState(['g.g.g.'], { turn: 10 });
    initialVisibility(state, ctx);
    const options = { logged: new Set<never>(), depthMax: 8, deliver: true };
    const before = hashState(state);
    expect(() =>
      transact(state, ctx, SYSTEMS, (active) => revealTiles(state, active, 0, [0, 3]), options),
    ).toThrow(RangeError);
    expect(hashState(state)).toBe(before);
    const events = transact(
      state,
      ctx,
      SYSTEMS,
      (active) => revealTiles(state, active, 0, [2, 0, 1, 0]),
      options,
    );
    expect(events).toEqual([
      expect.objectContaining({ type: 'TilesRevealed', unit: null, tiles: [0, 1, 2], seenBy: [0] }),
    ]);
    expect(ctx.cache.visible.get(0)?.size).toBe(0);
    expect(visibleTiles(ctx, 0)).toEqual([]);
    expect(isVisible(ctx, 0, 1)).toBe(false);
    expect(isExplored(state, 0, 1)).toBe(true);
    expect(seenTile(state, 0, 1)?.turn).toBe(10);
    expect(Object.values(state.civs[0]!.seen).map(({ turn }) => turn)).toEqual([10, 10, 10]);
    expect(
      transact(state, ctx, SYSTEMS, (active) => revealTiles(state, active, 0, [2, 0, 1]), options),
    ).toEqual([]);
    state.meta.turn = 11;
    state.map.tiles[1]!.road = true;
    expect(
      transact(state, ctx, SYSTEMS, (active) => refreshSeenTile(state, active, 0, 1), options),
    ).toEqual([expect.objectContaining({ type: 'VisibilityChanged', civ: 0, seenBy: [0] })]);
    expect(state.civs[0]!.seen[1]).toMatchObject({ turn: 11, road: true });
    expect(checkInvariants(state, ctx)).toEqual([]);
    return hashState(state);
  }
  expect(run()).toBe(run());
});

test('WP-013-AC2 WP-013-AC3 MAP-940 MAP-970: full grants share direct sight without recursively sharing another grant', () => {
  const { state, ctx, tiles } = makeState(['gAg.g.g.g.g.g.g.g.g.gZ'], {
    civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea' }, { civType: 'civ.egypt' }],
    units: { A: { owner: 1, type: 'unit.warrior' }, Z: { owner: 2, type: 'unit.warrior' } },
  });
  const granted = {
    ...ctx,
    providedEffects: (
      _state: unknown,
      _ctx: unknown,
      target: Parameters<NonNullable<typeof ctx.providedEffects>>[2],
    ) =>
      target.kind === 'civ' && target.civ < 2
        ? [
            {
              effect: {
                kind: 'vision.grant',
                scope: 'civ' as const,
                params: { giver: target.civ + 1, extent: 'full' },
                when: [],
              },
              source: { kind: 'alliance' as const, id: 'fixture', civ: target.civ + 1, city: null },
            },
          ]
        : [],
  };
  initialVisibility(state, granted);
  expect(isVisible(granted, 0, tiles.A!)).toBe(true);
  expect(isVisible(granted, 1, tiles.Z!)).toBe(true);
  expect(isVisible(granted, 0, tiles.Z!)).toBe(false);
  expect(checkInvariants(state, granted)).toEqual([]);
});

test('WP-013-AC2 MAP-910: conditional sight requires the matching class and filters and is ignored while embarked', () => {
  const { state, ctx, tiles, units } = makeState(['gUg.g.gTg.g.'], {
    units: { U: { owner: 0, type: 'unit.warrior' } },
  });
  function sees(unitClass: string, domain: string) {
    const withSight = {
      ...ctx,
      providedEffects: (
        _state: unknown,
        _ctx: unknown,
        target: Parameters<NonNullable<typeof ctx.providedEffects>>[2],
      ) =>
        target.kind === 'unit'
          ? [
              {
                effect: {
                  kind: 'sight.flat',
                  scope: 'units' as const,
                  params: { amount: 1, domain },
                  when: [{ kind: 'self.class', params: { in: [unitClass] } }],
                },
                source: { kind: 'leaderAbility' as const, id: 'fixture', civ: 0, city: null },
              },
            ]
          : [],
    };
    initialVisibility(state, withSight);
    return isVisible(withSight, 0, tiles.T!);
  }
  expect(sees('uclass.recon', 'land')).toBe(false);
  expect(sees('uclass.melee', 'naval')).toBe(false);
  expect(sees('uclass.melee', 'land')).toBe(true);
  state.units[units.U!]!.embarked = true;
  expect(sees('uclass.melee', 'land')).toBe(false);
});

test('WP-013-AC2 MAP-930: odd-r sight takes alternate routes and only sees higher tiles at radius plus one', () => {
  const { state, tiles } = makeState(['g.g.g.gAgZ', ' g.gUgWgEgM', 'g.g.g.g.g.'], {
    tiles: { W: { feature: 'feat.woods' }, M: { relief: 'mountain' } },
  });
  const { U, W, A, E, M, Z } = tiles;
  const sight = () => lineOfSight(state, U!, 2);
  expect(lineOfSight(state, U!, 1).size).toBe(7);
  expect(sight().has(W!)).toBe(true);
  expect(sight().has(A!)).toBe(true);
  expect(sight().has(E!)).toBe(false);
  state.map.tiles[E!]!.relief = 'mountain';
  expect(sight().has(E!)).toBe(true);
  state.map.tiles[E!]!.relief = 'flat';
  state.map.tiles[U!]!.relief = 'hills';
  expect(sight().has(E!)).toBe(true);
  state.map.tiles[W!]!.relief = 'hills';
  state.map.tiles[E!]!.relief = 'mountain';
  expect(sight().has(E!)).toBe(false);
  state.map.tiles[U!]!.relief = 'flat';
  state.map.tiles[W!]!.relief = 'flat';
  state.map.tiles[W!]!.feature = null;
  state.map.tiles[E!]!.relief = 'flat';
  expect(sight().has(M!)).toBe(true);
  expect(sight().has(Z!)).toBe(false);
});

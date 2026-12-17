import { describe, expect, test } from 'vitest';
import { aiView } from '#ai/view.ts';
import { canonicalJson } from '#core/hash.ts';
import { predict, tileYield, validateCommand } from '#rules/api.ts';
import { amenitySurplus } from '#rules/cities/amenities.ts';
import { standingWalls, wallTier } from '#rules/combat/cityDefense.ts';
import { dangerSelector } from '#rules/combat/selectors.ts';
import { atWar, pairOf } from '#rules/diplomacy/selectors.ts';
import { adjacency } from '#rules/districts/selectors.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { distance } from '#rules/mapgen/placement.ts';
import { knowsTech } from '#rules/tech/selectors.ts';
import { availableCopies } from '#rules/tiles/resources.ts';
import { loadAIScenario } from '../support/aiScenario.ts';
import { MakeStateError, makeState } from '../support/makeState.ts';

const scenarios = [
  'ai-s01',
  'ai-s02',
  'ai-s03',
  'ai-s04',
  'ai-s05',
  'ai-s06',
  'ai-s07',
  'ai-s08',
  'ai-s10',
  'ai-s11',
  'ai-s12',
  'ai-s13',
  'ai-s14',
  'ai-s15',
  'ai-s16',
  'ai-s17',
] as const;

function checkScenario(id: (typeof scenarios)[number]) {
  const { state, ctx, tiles, units, cities } = loadAIScenario(id);
  const civ = id === 'ai-s12' ? 2 : id === 'ai-s13' ? 3 : 1;
  expect(state.meta).toMatchObject({ activeCiv: civ, phase: 'ai', turn: 1, setup: { seed: id } });
  expect(state.civs[civ]).toMatchObject({
    isHuman: false,
    kind: id === 'ai-s12' ? 'cityState' : id === 'ai-s13' ? 'barbarian' : 'major',
  });
  expect(canonicalJson(state)).toBe(canonicalJson(loadAIScenario(id).state));

  const tile = (label: string) => state.map.tiles[tiles[label]!]!;
  const unit = (label: string) => state.units[units[label]!]!;
  const city = (label: string) => state.cities[cities[label]!]!;
  const adjacent = (a: string, b: string) => neighbours(state, tiles[a]!).includes(tiles[b]!);
  const hit = (type: 'MeleeAttack' | 'RangedAttack', a: string, b: string) =>
    predict(state, ctx, { type, civ, unit: units[a]!, target: tiles[b]! });
  const visible = (label: string) => ctx.cache.visible.get(civ)?.has(tiles[label]!);
  const act = (label: string, type: string, owner = civ, hp = 100) => {
    expect(unit(label)).toMatchObject({ tile: tiles[label], type, owner, hp });
  };

  switch (id) {
    case 'ai-s01':
      act('A', 'unit.swordsman');
      expect(unit('A').moves).toBeGreaterThan(0);
      expect(city('B')).toMatchObject({ tile: tiles.B, owner: 0, hp: 0 });
      expect(adjacent('A', 'B')).toBe(true);
      expect(atWar(state, civ, 0)).toBe(true);
      break;
    case 'ai-s02': {
      act('X', 'unit.warrior', 0, 20);
      const combined = ['A', 'B'].reduce((sum, label) => {
        expect(unit(label)).toMatchObject({
          type: 'unit.archer',
          owner: civ,
          tile: tiles[label],
        });
        expect(
          validateCommand(
            state,
            { type: 'RangedAttack', civ, unit: units[label]!, target: tiles.X! },
            ctx,
          ).ok,
        ).toBe(true);
        return sum + hit('RangedAttack', label, 'X')!.low.defender.damage;
      }, 0);
      expect(combined).toBeGreaterThanOrEqual(20);
      break;
    }
    case 'ai-s03':
      act('A', 'unit.warrior');
      act('X', 'unit.musketman', 0);
      expect(adjacent('A', 'X')).toBe(true);
      expect(hit('MeleeAttack', 'A', 'X')!.expected.attacker!.damage).toBeGreaterThanOrEqual(100);
      break;
    case 'ai-s04': {
      act('A', 'unit.settler');
      act('X', 'unit.spearman', 3);
      expect(Object.values(state.units).filter((actor) => actor.owner === civ)).toEqual([
        unit('A'),
      ]);
      expect(visible('X')).toBe(true);
      const route = state.map.tiles.slice(tiles.A!, tiles.B! + 1);
      expect(route.every(({ relief }) => relief === 'flat')).toBe(true);
      expect(route.some((_, i) => distance(state.map, tiles.A! + i, tiles.X!) <= 2)).toBe(true);
      break;
    }
    case 'ai-s05':
      expect(pairOf(state, civ, 0)).toMatchObject({ status: 'war', met: 1 });
      expect(state.civs[civ]!.capital).toBe(city('C').id);
      expect(unit('C1')).toMatchObject({ owner: civ, type: 'unit.warrior', tile: tiles.C });
      act('A', 'unit.warrior');
      act('B', 'unit.archer');
      break;
    case 'ai-s06': {
      for (const label of ['A', 'B', 'C']) act(label, 'unit.swordsman');
      for (const label of ['D', 'E']) act(label, 'unit.catapult');
      act('F', 'unit.archer');
      expect(state.ai[civ]).toMatchObject({ posture: 'attack', warTarget: 0 });
      expect(atWar(state, civ, 0)).toBe(true);
      expect(city('X')).toMatchObject({ owner: 0, tile: tiles.X });
      expect(wallTier(state, city('X'))).toBe(2);
      expect(standingWalls(city('X'))).toBe(true);
      const ancient = loadAIScenario(id, 'ancient');
      const other = ancient.state.cities[ancient.cities.X!]!;
      expect(wallTier(ancient.state, other)).toBe(1);
      expect(standingWalls(other)).toBe(true);
      expect(canonicalJson(ancient.state)).toBe(canonicalJson(loadAIScenario(id, 'ancient').state));
      break;
    }
    case 'ai-s07':
      act('A', 'unit.warrior', civ, 30);
      act('X', 'unit.musketman', 0);
      expect(adjacent('A', 'X')).toBe(true);
      expect(hit('MeleeAttack', 'A', 'X')!.high.defender.hpAfter).toBeGreaterThan(0);
      expect(dangerSelector(state, civ, ctx, () => false)(unit('A'), tiles.A!)).toBeGreaterThan(0);
      break;
    case 'ai-s08':
      act('A', 'unit.settler');
      expect(state.tech.civs[civ]!.queue).toEqual([]);
      break;
    case 'ai-s10': {
      const yields = ['A', 'B'].map((label) => {
        expect(tile(label)).toMatchObject({ owner: civ, city: cities.C, resource: null });
        expect(
          validateCommand(
            state,
            {
              type: 'SetQueue',
              civ,
              city: cities.C!,
              repeat: false,
              items: [{ kind: 'district', id: 'dist.campus', tile: tiles[label]! }],
            },
            ctx,
          ).ok,
        ).toBe(true);
        return tileYield(state, ctx, tiles[label]!, civ);
      });
      expect(yields[0]).toEqual(yields[1]);
      expect(
        ['A', 'B'].map((label) => adjacency(state, ctx, civ, 'dist.campus', tiles[label]!).total),
      ).toEqual([30, 10]);
      break;
    }
    case 'ai-s11':
      act('L', 'unit.builder');
      expect(tile('L')).toMatchObject({
        owner: civ,
        city: cities.C,
        improvement: null,
        resource: 'res.silk',
      });
      expect(amenitySurplus(state, ctx, city('C'))).toBe(-3);
      expect(
        validateCommand(
          state,
          {
            type: 'BuildImprovement',
            civ,
            unit: units.L!,
            improvement: 'imp.plantation',
          },
          ctx,
        ).ok,
      ).toBe(true);
      break;
    case 'ai-s12':
      act('A', 'unit.warrior');
      act('X', 'unit.warrior', 4);
      expect(state.civs[4]!.kind).toBe('barbarian');
      expect(tile('C').owner).toBe(civ);
      expect(distance(state.map, tiles.C!, tiles.X!)).toBeLessThanOrEqual(3);
      expect(adjacent('A', 'X')).toBe(true);
      expect(visible('X')).toBe(true);
      break;
    case 'ai-s13':
      act('A', 'unit.warrior', civ, 40);
      expect(Object.values(state.units)).toEqual([unit('A')]);
      expect(adjacent('A', 'B')).toBe(true);
      expect(tile('B')).toMatchObject({ owner: 0, improvement: 'imp.farm', pillaged: false });
      break;
    case 'ai-s14':
      act('A', 'unit.warrior');
      act('X', 'unit.quadrireme', 0);
      expect(unit('A').embarked).toBe(true);
      expect(visible('X')).toBe(true);
      expect(tile('A').terrain).toBe('ter.coast');
      expect(
        validateCommand(state, { type: 'MoveUnit', civ, unit: units.A!, path: [tiles.L!] }, ctx).ok,
      ).toBe(true);
      expect(dangerSelector(state, civ, ctx, () => false)(unit('A'), tiles.A!)).toBeGreaterThan(0);
      break;
    case 'ai-s15':
      expect(state.civs[civ]!.gold).toBeGreaterThan(0);
      expect(availableCopies(state, ctx, civ)['res.iron'] ?? 0).toBe(0);
      expect(knowsTech(state, civ, 'tech.iron_working')).toBe(true);
      expect(
        validateCommand(
          state,
          {
            type: 'SetQueue',
            civ,
            city: cities.C!,
            repeat: false,
            items: [{ kind: 'unit', id: 'unit.swordsman' }],
          },
          ctx,
        ).ok,
      ).toBe(false);
      break;
    case 'ai-s16':
      act('C', 'unit.settler');
      expect(state.civs[civ]!.leader).toBe('ldr.seondeok');
      expect(state.meta.setup.flags.aiFocusPreferred).toBe(true);
      break;
    case 'ai-s17': {
      act('A', 'unit.swordsman');
      act('B', 'unit.swordsman');
      act('C', 'unit.catapult');
      act('D', 'unit.archer');
      act('G', 'unit.galley');
      act('Q', 'unit.quadrireme');
      expect(city('P')).toMatchObject({ tile: tiles.P, owner: civ });
      expect(city('X')).toMatchObject({ tile: tiles.X, owner: 0 });
      expect(tile('P').landmass).not.toBe(tile('X').landmass);
      const route = state.map.tiles.slice(tiles.P! + 1, tiles.X!);
      expect(route.map(({ terrain }) => terrain)).toEqual(Array(6).fill('ter.coast'));
      expect(aiView(state, civ, ctx).landing(tiles.X!)).toMatchObject({
        port: tiles.P,
        length: 6,
      });
      expect(availableCopies(state, ctx, civ)['res.iron']).toBe(2);
      expect(atWar(state, civ, 0)).toBe(true);
      expect(state.ai[civ]).toMatchObject({ posture: 'attack', warTarget: 0 });
      expect(knowsTech(state, civ, 'tech.shipbuilding')).toBe(true);
      break;
    }
  }
}

for (const id of scenarios) {
  describe(id.toUpperCase(), () => {
    test('WP-166-AC1 WP-166-AC2 WP-166-AC3 WP-166-AC4 WP-166-AC6 TEST-700 loads the table recipe reproducibly', () => {
      checkScenario(id);
    });
  });
}

test('WP-166-AC5 TEST-700 rejects a missing actor label without retaining a partial fixture', () => {
  const options = {
    units: { A: { owner: 1, type: 'unit.archer' }, B: { owner: 0, type: 'unit.warrior' } },
  } as const;
  const snapshot = canonicalJson(options);
  expect(() => makeState(['gA'], options)).toThrow(MakeStateError);
  expect(() => makeState(['gA'], options)).toThrow("unknown label 'B' in options.units");
  expect(canonicalJson(options)).toBe(snapshot);
  expect(Object.keys(makeState(['gAgB'], options).state.units)).toEqual(['1', '2']);
});

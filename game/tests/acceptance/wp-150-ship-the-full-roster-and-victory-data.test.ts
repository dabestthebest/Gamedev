import { expect, test } from 'vitest';
import { createContext, createGame, hashState } from '#rules/api.ts';
import type { GameSetupInput } from '#rules/state/types.ts';
import { configurations, sampleMap } from '#tools/mapcheck.ts';
import { loadRuleset, validateShippedData } from '#tools/validate-data.ts';

test('WP-150-AC4 CIV-800 MAP-570 MAP-580 MAP-600: check land fairness with assigned seat tie order', () => {
  const rules = loadRuleset();
  const config = configurations.find(
    ({ type, size, civs }) => type === 'continents' && size === 'small' && civs === 3,
  )!;
  const { log } = sampleMap(rules, config, 92);
  expect(log.failedChecks).toEqual([]);
  expect(log.fallback).toBe(false);
  expect(log.placementAttempts).toBeLessThanOrEqual(rules.constants.MAP!.MAPCHECK_P99_ATTEMPTS!);
});

test('WP-150-AC5 CIV-010: grouped records reject invalid leader references', () => {
  expect(() =>
    loadRuleset((raw) => {
      const file = raw['civs.json'] as { civs: Record<string, { leader: string }> };
      file.civs['civ.aztec']!.leader = 'ldr.unknown';
    }),
  ).toThrow(/unknown reference ldr\.unknown/);
});

test('WP-150-AC1 AC2 AC3 AC4 AC6 CIV-010 CIV-020 CIV-030 CIV-040 CIV-800 CIV-810 CIV-820 VIC-030: roster resolves seats deterministically', () => {
  const rules = validateShippedData();
  const input: GameSetupInput = {
    seed: 'vic-12',
    mapSize: 'mapsize.small',
    mapType: 'random',
    difficulty: 'diff.prince',
    players: [
      { civType: 'civ.korea', human: true },
      { civType: 'random', human: false },
      { civType: 'random', human: false },
    ],
    cityStateCount: 0,
    barbarians: 'off',
    villages: true,
    victories: { domination: true, science: true, culture: true },
    religionLimit: 'standard',
    startQuality: 'balanced',
    flags: {},
  };
  const { state } = createGame(input, createContext(rules));
  expect(hashState(state)).toBe(hashState(createGame(input, createContext(rules)).state));
  expect(new Set(state.meta.setup.players.map(({ civType }) => civType)).size).toBe(3);
  expect(state.meta.setup.players.every(({ civType }) => !!rules.civs?.[civType])).toBe(true);
  expect(rules.order.civ).toEqual([
    'civ.aztec',
    'civ.korea',
    'civ.greece',
    'civ.england',
    'civ.arabia',
    'civ.rome',
  ]);
  expect(rules.civs?.['civ.korea']).toMatchObject({
    cityNames: Array.from({ length: 16 }, (_, n) => `CITY_KOREA_${String(n + 1).padStart(2, '0')}`),
    startBias: [{ kind: 'hills', target: null, tier: 2 }],
  });
  expect(rules.palette).toHaveLength(14);
  expect(state.civs[0]).toMatchObject({ leader: 'ldr.seondeok', colour: 1 });
  expect(() =>
    createGame({ ...input, players: [input.players[0]!, input.players[0]!] }, createContext(rules)),
  ).toThrow('ERR_VICTORY_SETUP_CIV_DUPLICATE');
});

test('WP-150-AC1 WP-150-AC4 CIV-040: replacement and project records retain their canonical requirements', () => {
  const { records } = loadRuleset();
  expect(records['unit.eagle_warrior']).toMatchObject({
    civ: 'civ.aztec',
    replaces: 'unit.warrior',
    cs: 28,
    cost: 500,
  });
  expect(records['dist.seowon']).toMatchObject({ civ: 'civ.korea', replaces: 'dist.campus' });
  expect(records['dist.acropolis']).toMatchObject({
    civ: 'civ.greece',
    replaces: 'dist.theater_square',
  });
  expect(records['unit.legion']).toMatchObject({
    civ: 'civ.rome',
    replaces: 'unit.swordsman',
    cs: 40,
  });
  expect(records['dist.royal_navy_dockyard']).toMatchObject({
    civ: 'civ.england',
    replaces: 'dist.harbor',
  });
  expect(records['bld.madrasa']).toMatchObject({ civ: 'civ.arabia', replaces: 'bld.university' });
  for (const name of ['booster', 'guidance', 'capsule'])
    expect(records['proj.launch_' + name]).toMatchObject({
      tech: 'tech.rocketry',
      requiresBuilding: 'bld.factory',
      onePerCityGroup: 'launch',
    });
  expect(records['proj.utopia']).toMatchObject({ requiresPolicies: 20, baseCost: 4500 });
});

import { expect, test } from 'vitest';
import { canonicalJson } from '#core/hash.ts';
import { sortedKeys } from '#core/sort.ts';
import { seedRng } from '#core/rng.ts';
import { allocateId } from '#rules/state/allocate.ts';
import { checkCoreInvariants } from '#rules/state/invariants.ts';
import type { CoreState, Unit } from '#rules/state/types.ts';

function state(): CoreState {
  const seed = 'wp-004a';
  return {
    meta: {
      schemaVersion: 1,
      rulesetVersion: 'test',
      rulesetHash: 'test',
      setup: {
        seed,
        mapSize: 'mapsize.small',
        mapType: 'maptype.continents',
        difficulty: 'diff.prince',
        players: [{ civType: 'civ.rome', human: true }],
        cityStateCount: 0,
        barbarians: 'normal',
        villages: true,
        victories: { domination: true, science: true, culture: true },
        religionLimit: 'standard',
        startQuality: 'balanced',
        flags: {},
      },
      turn: 1,
      phase: 'player',
      activeCiv: 0,
      nextId: 1,
      rng: {
        combat: seedRng(seed, 'combat'),
        barbarians: seedRng(seed, 'barbarians'),
        cityStates: seedRng(seed, 'cityStates'),
        greatPeople: seedRng(seed, 'greatPeople'),
        general: seedRng(seed, 'general'),
      },
    },
    map: {
      width: 1,
      height: 1,
      tiles: [
        {
          terrain: 'ter.grassland',
          relief: 'flat',
          feature: null,
          resource: null,
          rivers: 0,
          naturalWonder: null,
          improvement: null,
          pillaged: false,
          road: false,
          owner: null,
          city: null,
          landmass: 1,
          waterBody: 0,
        },
      ],
      rivers: [],
      starts: [0],
    },
    civs: [
      {
        id: 0,
        kind: 'major',
        civType: 'civ.rome',
        leader: 'ldr.trajan',
        cityStateType: null,
        isHuman: true,
        alive: true,
        eliminatedTurn: null,
        capital: null,
        originalCapital: null,
        colour: 0,
        difficulty: 'diff.prince',
        gold: 0,
        faith: 0,
        deficitTurns: 0,
        warWeariness: 0,
        settlersTrained: 0,
        buildersTrained: 0,
        cityNameIndex: 0,
        explored: 'AA==',
        seen: {},
      },
    ],
    cities: {},
    units: {},
    stats: {},
    log: { nextSeq: 1, entries: [] },
  };
}

function unit(id: number, tile: number): Unit {
  return {
    id,
    tile,
    owner: 0,
    type: 'unit.warrior',
    hp: 100,
    moves: 8,
    maxMoves: 8,
    xp: 0,
    xpBonusPct: 0,
    movesBonus: 0,
    promotions: [],
    embarked: false,
    charges: 0,
    order: null,
    homeCity: null,
    createdTurn: 1,
    movedTurn: null,
    attackedTurn: null,
    pillagedTurn: null,
    attacksThisTurn: 0,
    movementLocked: false,
    fortifyTurns: 0,
  };
}

test('WP-004a-AC1 WP-004a-AC2 WP-004a-AC4 ARCH-280 ARCH-300 ARCH-310: valid state and traversal are deterministic', () => {
  const fixture = state();
  fixture.units[allocateId(fixture.meta)] = unit(1, 0);
  expect(allocateId(fixture.meta)).toBe(2);
  expect(fixture.meta.nextId).toBe(3);
  expect(sortedKeys({ '10': 1, '2': 1 }, 'numeric')).toEqual(['2', '10']);
  expect(canonicalJson(state())).toBe(canonicalJson(state()));
  expect(checkCoreInvariants(fixture)).toEqual([]);
  expect(checkCoreInvariants(fixture)).toEqual([]);
});

test('WP-004a-AC3 WP-004a-AC5 WP-004a-AC6 ARCH-310 ARCH-320 ARCH-330: invalid references, visibility and stats are rejected without mutation', () => {
  const fixture = state();
  fixture.units[1] = unit(1, 99);
  fixture.civs[0]!.explored = 'Ag==';
  fixture.stats[0] = { wrong: 5 };
  const before = canonicalJson(fixture);
  expect(checkCoreInvariants(fixture).map(({ code }) => code)).toEqual([
    'STATE_FOG',
    'STATE_ID',
    'STATE_REFERENCE',
    'STATE_STAT',
  ]);
  expect(canonicalJson(fixture)).toBe(before);
  fixture.units[1]!.hp = 0.1;
  expect(checkCoreInvariants(fixture)).toEqual([
    { system: 'core', code: 'STATE_JSON', message: '$.units.1.hp is not plain integer JSON' },
  ]);
});

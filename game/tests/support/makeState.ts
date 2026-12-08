import { readFileSync } from 'node:fs';
import { createBitset, encodeBitset } from '#core/bitset.ts';
import { seedRng } from '#core/rng.ts';
import { applyCommand, checkInvariants, createContext } from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import type { Civ, Unit } from '#rules/state/types.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { CURRENT_SCHEMA_VERSION } from '#rules/state/version.ts';
import { asciiMap, MakeStateError } from './asciiMap.ts';
import type { MapOptions } from './asciiMap.ts';
import { testRuleset } from './ruleset.ts';

export { MakeStateError };

type Seat = {
  civType?: Civ['civType'];
  kind?: Civ['kind'];
  cityStateType?: Civ['cityStateType'];
  human?: boolean;
};
type UnitSpec = Pick<Unit, 'owner' | 'type'> &
  Partial<Pick<Unit, 'hp' | 'xp' | 'moves' | 'promotions' | 'embarked'>>;
export interface MakeStateOptions extends MapOptions {
  rules?: ReturnType<typeof testRuleset>;
  seed?: string;
  civs?: Seat[];
  units?: Record<string, UnitSpec | UnitSpec[]>;
  gold?: Record<number, number>;
  turn?: number;
  activeCiv?: number;
  flags?: Record<string, boolean>;
}

export function makeState(rows: readonly string[], options: MakeStateOptions = {}) {
  const { map, labels: tiles, index } = asciiMap(rows, options);
  const rules = options.rules ?? testRuleset();
  const ctx = createContext(rules, { checkInvariants: true, allowDebug: true });
  const seed = options.seed ?? 'test';
  const seats: Seat[] = options.civs ?? [
    { civType: 'civ.rome', human: true },
    { civType: 'civ.korea' },
  ];
  const allSeats: Seat[] = [...seats, { kind: 'freeCities' }, { kind: 'barbarian' }];
  const civs = allSeats.map((seat, id): Civ => {
    const kind = seat.kind ?? 'major';
    return {
      id,
      kind,
      civType: seat.civType ?? null,
      leader: null,
      cityStateType: seat.cityStateType ?? null,
      isHuman: seat.human ?? false,
      alive: true,
      eliminatedTurn: null,
      capital: null,
      originalCapital: null,
      colour: id,
      difficulty: 'diff.prince',
      gold: (options.gold?.[id] ?? 0) * 10,
      faith: 0,
      deficitTurns: 0,
      warWeariness: 0,
      settlersTrained: 0,
      buildersTrained: 0,
      cityNameIndex: 0,
      explored: kind === 'major' ? encodeBitset(createBitset(map.tiles.length)) : '',
      seen: {},
    };
  });
  const activeCiv = options.activeCiv ?? 0;
  const state: GameState = {
    meta: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      rulesetVersion: rules.version,
      rulesetHash: rules.hash,
      activeCiv,
      turn: options.turn ?? 1,
      phase: civs[activeCiv]?.isHuman ? 'player' : 'ai',
      nextId: 1,
      setup: {
        seed,
        mapSize: 'mapsize.medium',
        mapType: 'maptype.continents',
        difficulty: 'diff.prince',
        players: civs
          .filter((civ) => civ.kind === 'major')
          .map((civ) => {
            if (!civ.civType) throw new MakeStateError('Major civilization needs a civType');
            return { civType: civ.civType, human: civ.isHuman };
          }),
        cityStateCount: civs.filter((civ) => civ.kind === 'cityState').length,
        barbarians: 'normal',
        villages: true,
        victories: { domination: true, science: true, culture: true },
        religionLimit: 'standard',
        startQuality: 'balanced',
        flags: { ...options.flags },
      },
      rng: {
        combat: seedRng(seed, 'combat'),
        barbarians: seedRng(seed, 'barbarians'),
        cityStates: seedRng(seed, 'cityStates'),
        greatPeople: seedRng(seed, 'greatPeople'),
        general: seedRng(seed, 'general'),
      },
    },
    map,
    civs,
    cities: {},
    units: {},
    stats: {},
    log: { entries: [], nextSeq: 0 },
    ai: {},
    cityStates: { states: {}, influence: {} },
    culture: { civs: {}, greatWorks: {} },
    diplomacy: { pairs: {}, views: {}, proposals: {}, deals: {} },
    districts: { byTile: {}, pins: {} },
    eras: { world: 'era.ancient', worldSince: 1, countdown: null, civs: {}, firsts: {} },
    greatPeople: {
      points: {},
      offers: {},
      claimed: {},
      passed: {},
      autoEligible: {},
      recruited: {},
      units: {},
      prophetsClaimed: 0,
    },
    history: { turns: [], moments: [], markers: [], owners: '' },
    loyalty: { cities: {}, joinOffers: {}, barred: {}, revolted: {} },
    religion: { pantheons: {}, religions: {}, cities: {}, missionaries: {}, foundable: [] },
    tech: { civs: {} },
    trade: { routes: {}, posts: {} },
    wonders: { built: {}, sites: {} },
    victory: {
      winner: null,
      type: null,
      turn: null,
      continued: false,
      resume: null,
      retiredTurn: null,
      spaceComponents: {},
      warnings: [],
    },
    world: {
      camps: {},
      campBlocks: {},
      nextCampTurn: 0,
      spawnCount: 0,
      villages: [],
      villageOffers: {},
      lastVillageReward: {},
      naturalWonders: {},
      alpineUnits: [],
      homes: {},
    },
  };
  for (const [tile, { naturalWonder }] of map.tiles.entries()) {
    if (!naturalWonder) continue;
    const record = (state.world.naturalWonders[naturalWonder] ??= {
      tiles: [],
      discoveredBy: [],
      firstTurn: null,
    });
    record.tiles.push(tile);
  }
  const units: Record<string, number> = {};
  for (const [label, entries] of Object.entries(options.units ?? {})) {
    const tile = index(label, 'units');
    for (const [i, spec] of (Array.isArray(entries) ? entries : [entries]).entries()) {
      const { moves, charges } = rules.records[spec.type] ?? {};
      if (typeof moves !== 'number' || typeof charges !== 'number')
        throw new MakeStateError('Unknown unit type ' + spec.type);
      const id = state.meta.nextId++;
      state.units[id] = {
        id,
        owner: spec.owner,
        type: spec.type,
        tile,
        hp: spec.hp ?? 100,
        moves: spec.moves ?? moves,
        maxMoves: moves,
        xp: spec.xp ?? 0,
        xpBonusPct: 0,
        movesBonus: 0,
        promotions: [...(spec.promotions ?? [])],
        embarked: spec.embarked ?? false,
        charges,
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
      units[i === 0 ? label : label + i] = id;
    }
  }
  initialVisibility(state, ctx);
  const failures = checkInvariants(state, ctx);
  if (failures.length) throw new MakeStateError(failures.map(({ message }) => message).join('; '));
  return { state, ctx, tiles, units, cities: {} };
}

export function loadMapFixture(name: string) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new MakeStateError('Invalid fixture name ' + name);
  const contents = readFileSync(
    new URL('../fixtures/maps/' + name + '.txt', import.meta.url),
    'utf8',
  );
  const [header, json, rows] = contents.replaceAll('\r\n', '\n').split(/^---\n/gm);
  if (!header?.startsWith('# ' + name + ':') || !json || !rows)
    throw new MakeStateError('Invalid fixture ' + name);
  return makeState(rows.trimEnd().split('\n'), JSON.parse(json) as MakeStateOptions);
}

export function dispatch(fixture: ReturnType<typeof makeState>, command: Command) {
  const result = applyCommand(fixture.state, command, fixture.ctx);
  expectInvariants(fixture.state, fixture.ctx);
  return result;
}

export function expectInvariants(state: GameState, ctx: ReturnType<typeof makeState>['ctx']) {
  const errors = checkInvariants(state, ctx);
  if (errors.length)
    throw new MakeStateError(
      errors.map(({ system, code, message }) => `${system}/${code}: ${message}`).join('\n'),
    );
}

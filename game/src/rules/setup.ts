import { createBitset, encodeBitset } from '#core/bitset.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { selectCityStates } from '#rules/citystates/setup.ts';
import { composeGame } from '#rules/create.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { generateMap } from '#rules/mapgen/generate.ts';
import { validateMapSetup } from '#rules/mapgen/inputs.ts';
import type { MapGenResult } from '#rules/mapgen/types.ts';
import type { Civ, GameSetup } from '#rules/state/types.ts';
import { CURRENT_SCHEMA_VERSION } from '#rules/state/version.ts';
import { addStartingUnits } from '#rules/units/placement.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';

export { validateMapSetup };
export { generateMap };
export { mapSize, mapType } from '#rules/mapgen/inputs.ts';
export { distance as mapDistance, siteScore as startSiteScore } from '#rules/mapgen/placement.ts';
export {
  isPassableLand as isPassableMapLand,
  neighbours as mapNeighbours,
} from '#rules/map/selectors.ts';

function seat(id: number, kind: Civ['kind'], difficulty: Civ['difficulty']): Civ {
  return {
    id,
    kind,
    civType: null,
    leader: null,
    cityStateType: null,
    isHuman: false,
    alive: true,
    eliminatedTurn: null,
    capital: null,
    originalCapital: null,
    colour: id,
    difficulty,
    gold: 0,
    faith: 0,
    deficitTurns: 0,
    warWeariness: 0,
    settlersTrained: 0,
    buildersTrained: 0,
    cityNameIndex: 0,
    explored: '',
    seen: {},
  };
}

function placeMapFeatures(state: GameState, gen: MapGenResult, rules: Ruleset) {
  const strategicTiles = state.map.tiles.filter(
    ({ resource }) => resource !== null && rules.records[resource]?.class === 'strategic',
  ).length;
  const unitConstants = rules.constants.UNIT;
  const threshold = unitConstants?.STRATEGIC_SUPPLY_THRESHOLD_X10 ?? 20;
  state.meta.strategicSlotsPerSource =
    10 * strategicTiles < threshold * 5 * state.meta.setup.players.length
      ? (unitConstants?.SLOTS_PER_SOURCE_LOW_SUPPLY ?? 4)
      : (unitConstants?.SLOTS_PER_SOURCE ?? 3);
  for (const type of selectCityStates(state.meta.setup, rules, gen.cityStateSites.length)) {
    const kind = String(rules.cityStates![type]!.type);
    state.civs.push({
      ...seat(state.civs.length, 'cityState', state.meta.setup.difficulty),
      cityStateType: type,
      colour: Number(rules.cityStateKinds![kind]!.colourIndex),
    });
  }
  for (const id of ['freeCities', 'barbarian'] as const)
    state.civs.push(seat(state.civs.length, id, state.meta.setup.difficulty));
  const empty = encodeBitset(createBitset(state.map.tiles.length));
  for (const civ of state.civs) {
    if (civ.kind !== 'major') continue;
    civ.explored = empty;
    state.world.villageOffers[civ.id] = null;
    state.world.lastVillageReward[civ.id] = null;
    state.tech.civs[civ.id] = {
      known: [],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  }
  state.world.villages = gen.villages;
  state.world.naturalWonders = Object.fromEntries(
    Object.entries(gen.naturalWonders).map(([id, tiles]) => [
      id,
      { tiles, discoveredBy: [], firstTurn: null },
    ]),
  );
}

export function createGame(setup: GameSetup, ctx: RulesContext<Ruleset>) {
  return composeGame(setup, ctx, {
    validateSetup: () => validateMapSetup(setup, ctx.rules),
    resolveSetup: () => ({
      ...setup,
      players: setup.players.map((player) => ({ ...player })),
      victories: { ...setup.victories },
      flags: { ...setup.flags },
    }),
    createMajors: ({ players, difficulty }) =>
      players.map(({ civType, human }, i) => ({
        ...seat(i, 'major', difficulty),
        civType,
        isHuman: human,
        gold: 10 * (ctx.rules.constants.CITY?.STARTING_GOLD ?? 30),
      })),
    generateMap,
    addMinorCivs: placeMapFeatures,
    createSlices: () => ({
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
        nextCampTurn: ctx.rules.constants.WORLD?.BARB_FIRST_CAMP_TURN ?? 10,
        spawnCount: 0,
        villages: [],
        villageOffers: {},
        lastVillageReward: {},
        naturalWonders: {},
        alpineUnits: [],
        homes: {},
      },
    }),
    addStartingUnits,
    initialVisibility,
    systems: SYSTEMS,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    rulesetVersion: ctx.rules.version,
    rulesetHash: ctx.rules.hash,
    reactionDepthMax: 8,
  });
}

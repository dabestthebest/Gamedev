import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import {
  addWallBuilding,
  applySteel,
  clampWalls,
  healCityDefense,
  restoreEncampment,
  transferCityDefense,
} from './cityDefense.ts';
import { attack } from './land.ts';
import { strike } from './strike.ts';

const system = {
  id: 'combat',
  order: 80,
  commands: {
    MeleeAttack: attack('MeleeAttack'),
    RangedAttack: attack('RangedAttack'),
    CityStrike: strike('CityStrike'),
    EncampmentStrike: strike('EncampmentStrike'),
  },
  deferredCommands: [],
  reactions: {
    BuildingCompleted(state, { city, building }, { rules }) {
      const record = state.cities[city];
      if (record) addWallBuilding(state, rules, record, building);
    },
    TechResearched(state, { civ, tech, steelBecameHalfKnown }, { rules }) {
      if (tech === 'tech.steel') applySteel(state, rules, civ, steelBecameHalfKnown === true);
    },
    CivEliminated(state, _event, { rules }) {
      clampWalls(state, rules);
    },
    CityTransferred(state, { city, how }, ctx) {
      transferCityDefense(
        state,
        ctx,
        state.cities[city]!,
        how === 'captured' || how === 'returned',
      );
    },
    DistrictCompleted(state, { tile }, { rules }) {
      restoreEncampment(state, rules, tile);
    },
    DistrictRepaired(state, { tile, building }, { rules }) {
      if (building === null) restoreEncampment(state, rules, tile);
    },
  },
  settle: null,
  invariants: [],
  roundSteps: { cityDefense: healCityDefense },
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

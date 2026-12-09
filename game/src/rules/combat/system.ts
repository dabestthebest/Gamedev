import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { addWallBuilding, applySteel, clampWalls, healCityDefense } from './cityDefense.ts';
import { attack } from './land.ts';

const system = {
  id: 'combat',
  order: 80,
  commands: { MeleeAttack: attack('MeleeAttack'), RangedAttack: attack('RangedAttack') },
  deferredCommands: ['CityStrike', 'EncampmentStrike'],
  reactions: {
    BuildingCompleted(state, { city, building }, { rules }) {
      const record = state.cities[city];
      if (record) addWallBuilding(state, rules, record, building);
    },
    TechResearched(state, { civ, tech }, { rules }) {
      if (tech === 'tech.steel') applySteel(state, rules, civ);
    },
    CivEliminated(state, _event, { rules }) {
      clampWalls(state, rules);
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

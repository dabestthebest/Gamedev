import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { cityBeliefEffects, gateWorshipBuilding } from './beliefs.ts';
import { pantheonEffects } from './effects.ts';
import { createCityReligion } from './followers.ts';
import { enhanceReligion, foundReligion } from './founding.ts';
import { foundPantheon, settleFaith } from './pantheons.ts';
import { populationPressure, settlePressure } from './pressure.ts';
import { recordProphetClaim } from './prophets.ts';

const system = {
  id: 'religion',
  order: 140,
  commands: {
    FoundPantheon: foundPantheon,
    FoundReligion: foundReligion,
    EnhanceReligion: enhanceReligion,
  },
  deferredCommands: ['SpreadReligion', 'LaunchInquisition'],
  reactions: {
    CityFounded(state, { city }, ctx) {
      createCityReligion(state, ctx, city);
    },
    PopulationChanged: populationPressure,
    GreatPersonRecruited: recordProphetClaim,
    CivEliminated(state, { civ }) {
      state.religion.foundable = state.religion.foundable.filter((id) => id !== civ);
    },
  },
  settle: null,
  invariants: [],
  roundSteps: { faith: settleFaith, religionSpread: settlePressure },
  effectProviders: [pantheonEffects, cityBeliefEffects],
  itemGates: [gateWorshipBuilding],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [typeof pantheonEffects, typeof cityBeliefEffects];
  itemGates: [typeof gateWorshipBuilding];
  blockers: null;
  init: null;
};

export default system;

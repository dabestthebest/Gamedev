import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { pantheonEffects } from './effects.ts';
import { createCityReligion } from './followers.ts';
import { foundPantheon, settleFaith } from './pantheons.ts';
import { recordProphetClaim } from './prophets.ts';

const system = {
  id: 'religion',
  order: 140,
  commands: { FoundPantheon: foundPantheon },
  deferredCommands: ['FoundReligion', 'EnhanceReligion', 'SpreadReligion', 'LaunchInquisition'],
  reactions: {
    CityFounded(state, { city }, ctx) {
      createCityReligion(state, ctx, city);
    },
    GreatPersonRecruited: recordProphetClaim,
    CivEliminated(state, { civ }) {
      state.religion.foundable = state.religion.foundable.filter((id) => id !== civ);
    },
  },
  settle: null,
  invariants: [],
  roundSteps: { faith: settleFaith },
  effectProviders: [pantheonEffects],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [typeof pantheonEffects];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

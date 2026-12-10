import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { cityBeliefEffects, gateWorshipBuilding, unitBeliefEffects } from './beliefs.ts';
import { pantheonEffects } from './effects.ts';
import { createCityReligion } from './followers.ts';
import { enhanceReligion, foundReligion } from './founding.ts';
import { launchInquisition } from './inquisition.ts';
import { gateMissionary, recordMissionary, spreadReligion } from './missionaries.ts';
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
    SpreadReligion: spreadReligion,
    LaunchInquisition: launchInquisition,
  },
  deferredCommands: [],
  reactions: {
    CityFounded(state, { city }, ctx) {
      createCityReligion(state, ctx, city);
    },
    CityRazed(state, { city }) {
      delete state.religion.cities[city];
    },
    PopulationChanged: populationPressure,
    GreatPersonRecruited: recordProphetClaim,
    ItemPurchased: recordMissionary,
    UnitRemoved(state, { unit }) {
      delete state.religion.missionaries[unit];
    },
    CivEliminated(state, { civ }) {
      state.religion.foundable = state.religion.foundable.filter((id) => id !== civ);
    },
  },
  settle: null,
  invariants: [],
  roundSteps: { faith: settleFaith, religionSpread: settlePressure },
  effectProviders: [pantheonEffects, cityBeliefEffects, unitBeliefEffects],
  itemGates: [gateWorshipBuilding, gateMissionary],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [typeof pantheonEffects, typeof cityBeliefEffects, typeof unitBeliefEffects];
  itemGates: [typeof gateWorshipBuilding, typeof gateMissionary];
  blockers: null;
  init: null;
};

export default system;

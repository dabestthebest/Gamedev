import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import { initialEra } from './ages.ts';
import { chooseDedication } from './dedications.ts';
import { eraEffects } from './effects.ts';
import { onMomentEvent } from './moments.ts';
import { advanceWorldEra, livingMajors } from './world.ts';

const system = {
  id: 'eras',
  order: 120,
  commands: { ChooseDedication: chooseDedication },
  reactions: {
    VillageRewardGranted: onMomentEvent,
    CampDestroyed: onMomentEvent,
    CivsMet: onMomentEvent,
    CivEliminated: onMomentEvent,
    NaturalWonderDiscovered: onMomentEvent,
    CityFounded: onMomentEvent,
    PantheonFounded: onMomentEvent,
    ReligionFounded: onMomentEvent,
    ReligionEnhanced: onMomentEvent,
    CityConverted: onMomentEvent,
    GreatPersonRecruited: onMomentEvent,
    WonderCompleted: onMomentEvent,
    ItemProduced: onMomentEvent,
    ItemPurchased: onMomentEvent,
    BuildingCompleted: onMomentEvent,
    DistrictCompleted: onMomentEvent,
    CivEraEntered: onMomentEvent,
    PolicyTreeCompleted: onMomentEvent,
    CityGrew: onMomentEvent,
    TradeRouteStarted: onMomentEvent,
    TradeRouteChanged: onMomentEvent,
    SuzerainChanged: onMomentEvent,
    CityTransferred: onMomentEvent,
    FreeCityJoined: onMomentEvent,
    ProjectCompleted: onMomentEvent,
    EurekaTriggered: onMomentEvent,
    UnitRemoved: onMomentEvent,
    EffectGranted: onMomentEvent,
  },
  init(state: GameState, ctx: RulesContext<Ruleset>) {
    for (const civ of livingMajors(state)) state.eras.civs[civ] = initialEra(ctx.rules);
  },
  roundSteps: { eras: advanceWorldEra },
  settle: null,
  invariants: [],
  itemGates: [],
  effectProviders: [eraEffects],
  blockers: null,
} satisfies EngineSystem<Ruleset> & {
  init: unknown;
  roundSteps: object;
  itemGates: [];
  effectProviders: [typeof eraEffects];
  blockers: null;
};

export default system;

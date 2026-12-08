import type { Ruleset } from '#data/ruleset.ts';
import type { CommandType, GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { ResearchScratch } from '#rules/tech/system.ts';
import { assignCitizens, cityYields, growCities } from './economy.ts';
import { foundCity, renameCity } from './founding.ts';

const system = {
  id: 'cities',
  order: 110,
  commands: { FoundCity: foundCity, RenameCity: renameCity },
  deferredCommands: [
    'SetQueue',
    'PurchaseItem',
    'PurchaseTile',
    'LockTile',
    'SetSpecialists',
    'SetCityFocus',
    'SwapTile',
    'ResolveCapture',
  ],
  reactions: {},
  settle(state, ctx) {
    for (const city of Object.values(state.cities)) assignCitizens(state, ctx, city);
  },
  invariants: [],
  roundSteps: {
    yields(state: GameState, ctx: RulesContext<Ruleset>, scratch: ResearchScratch) {
      const science: NonNullable<ResearchScratch['science']> = {};
      for (const city of Object.values(state.cities)) {
        science[city.owner] =
          (science[city.owner] ?? 0) + cityYields(state, ctx, city).science.total;
      }
      scratch.science = science;
    },
    growth: growCities,
  },
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: CommandType[];
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

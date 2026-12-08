import type { Ruleset } from '#data/ruleset.ts';
import type { CommandType } from '#rules/_generated/registry.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { assignCitizens, growCities } from './economy.ts';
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
  roundSteps: { growth: growCities },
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

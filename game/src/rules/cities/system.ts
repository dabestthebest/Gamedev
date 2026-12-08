import type { Ruleset } from '#data/ruleset.ts';
import type { CommandType, GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { assignCitizens, cityYields, growCities } from './economy.ts';
import { foundCity, renameCity } from './founding.ts';
import { produceItems, purchaseItem, setQueue } from './production.ts';
import type { ProductionScratch } from './production.ts';

const system = {
  id: 'cities',
  order: 110,
  commands: {
    FoundCity: foundCity,
    RenameCity: renameCity,
    SetQueue: setQueue,
    PurchaseItem: purchaseItem,
  },
  deferredCommands: [
    'PurchaseTile',
    'LockTile',
    'SetSpecialists',
    'SetCityFocus',
    'SwapTile',
    'ResolveCapture',
  ],
  reactions: {
    BuildingCompleted(state, { city, building }) {
      const record = state.cities[city];
      const key = `building:${building}`;
      if (record && Object.hasOwn(record.progress, key)) {
        record.overflow += record.progress[key]!;
        delete record.progress[key];
      }
    },
  },
  settle(state, ctx) {
    for (const city of Object.values(state.cities)) assignCitizens(state, ctx, city);
  },
  invariants: [],
  roundSteps: {
    yields(
      state: GameState,
      ctx: RulesContext<Ruleset>,
      scratch: ProductionScratch & { science?: Partial<Record<CivId, number>> },
    ) {
      const science: Partial<Record<CivId, number>> = {};
      const production: NonNullable<ProductionScratch['production']> = {};
      for (const city of Object.values(state.cities)) {
        const yields = cityYields(state, ctx, city);
        science[city.owner] = (science[city.owner] ?? 0) + yields.science.total;
        production[city.id] = yields.production.total;
      }
      scratch.science = science;
      scratch.production = production;
    },
    growth: growCities,
    production: produceItems,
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

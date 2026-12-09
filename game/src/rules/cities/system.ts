import type { Ruleset } from '#data/ruleset.ts';
import type { CommandType, GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { claimTiles, growBorders, purchaseTile, swapTile } from './borders.ts';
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
    PurchaseTile: purchaseTile,
    SwapTile: swapTile,
  },
  deferredCommands: ['LockTile', 'SetSpecialists', 'SetCityFocus', 'ResolveCapture'],
  reactions: {
    WonderCompleted(state, { city: id }, ctx) {
      const city = state.cities[id];
      if (city)
        claimTiles(state, ctx, city, ctx.rules.constants.CITY?.WONDER_CLAIM_TILES ?? 2, 'wonder');
    },
    EffectGranted(state, { target, effect }, ctx) {
      if (
        target.kind !== 'city' ||
        effect.kind !== 'tiles' ||
        typeof effect.params.count !== 'number'
      )
        return;
      const city = state.cities[target.city];
      if (city) claimTiles(state, ctx, city, effect.params.count, 'reward');
    },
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
    borders(state: GameState, ctx: RulesContext<Ruleset>) {
      for (const city of Object.values(state.cities).sort(
        (a, b) => a.owner - b.owner || a.id - b.id,
      ))
        growBorders(state, ctx, city, cityYields(state, ctx, city).culture.total);
    },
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

import type { Ruleset } from '#data/ruleset.ts';
import type { CommandType, GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { isWorkable } from '#rules/map/selectors.ts';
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
  settle(state: GameState) {
    for (const city of Object.values(state.cities)) {
      const available = (tile: number) =>
        state.map.tiles[tile]?.city === city.id && isWorkable(state, tile);
      city.worked = city.worked.filter(available);
      city.locked = city.locked.filter((tile) => city.worked.includes(tile));
    }
  },
  invariants: [],
  roundSteps: {},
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

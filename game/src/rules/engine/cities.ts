import type { GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { City, CityAcquisition } from '#rules/state/types.ts';
import type { RulesContext } from './types.ts';

export function transferCity<R>(
  state: GameState,
  ctx: RulesContext<R>,
  city: City,
  to: CivId,
  how: Exclude<CityAcquisition['how'], 'founded'>,
) {
  const from = city.owner;
  city.owner = to;
  for (const tile of state.map.tiles) {
    if (tile.city === city.id) tile.owner = to;
  }
  ctx.emit(
    {
      type: 'CityTransferred',
      city: city.id,
      from,
      to,
      how,
      originalCapital: state.civs.some(({ originalCapital }) => originalCapital === city.id),
    },
    { tiles: [city.tile], civs: [from, to], global: false },
  );
}

export function removeCity<R>(state: GameState, ctx: RulesContext<R>, city: City) {
  delete state.cities[city.id];
  ctx.emit(
    { type: 'CityRemoved', city: city.id, owner: city.owner, tile: city.tile },
    { tiles: [city.tile], civs: [city.owner], global: false },
  );
}

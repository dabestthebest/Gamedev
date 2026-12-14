import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { isVisible } from '#rules/api.ts';
import type { GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { routeOptions } from '#rules/trade/selectors.ts';

export function tradeView(
  state: Readonly<GameState>,
  civ: number,
  trader: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  war = state.ai[civ]?.plannedWar,
) {
  const seen = state.civs[civ]?.seen;
  const known = (tile: number) =>
    isVisible(ctx, civ, tile) ? state.map.tiles[tile] : seen?.[tile];
  const camps = state.map.tiles.flatMap((_, tile) =>
    (isVisible(ctx, civ, tile) ? !!state.world.camps[tile] : seen?.[tile]?.camp) ? [tile] : [],
  );
  const axial = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  const centers = new Set(
    Object.values(state.cities).flatMap(({ owner, tile }) => (owner === civ ? [tile] : [])),
  );
  const roadConnected = (from: number, to: number) => {
    const connected = new Set([from]);
    for (const tile of connected) {
      if (tile === to) return true;
      for (const next of neighbours(state, tile)) {
        const row = known(next);
        if (centers.has(next) || (row?.owner === civ && row.road)) connected.add(next);
      }
    }
    return false;
  };
  const route = Object.values(state.trade.routes).find(
    ({ owner, trader: id }) => owner === civ && id === trader,
  );
  const memory = state.ai[civ];
  return {
    route,
    options: () => routeOptions(state, ctx, civ, trader),
    turn: state.meta.turn,
    focus: memory?.focus,
    war,
    home: state.units[trader]?.homeCity,
    campNearby: (path: readonly number[], radius: number) =>
      camps.some((camp) => path.some((tile) => hexDistance(axial(tile), axial(camp)) <= radius)),
    withoutRoad: (path: readonly number[]) => !roadConnected(path[0]!, path.at(-1)!),
    quest: (owner: number) =>
      state.cityStates.states[owner]?.quests[civ]?.kind === 'quest.trade_route',
    constants: ctx.rules.constants.AI!,
  };
}

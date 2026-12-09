import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isWater } from '#rules/map/selectors.ts';
import type { CityId, CivId } from '#rules/state/ids.ts';
import { addRoad } from '#rules/tiles/roads.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { immune } from './lifecycle.ts';
import { hostile } from './paths.ts';
import { moveTrader, returnToOrigin, revalidateRoutes } from './routes.ts';
import type { TradeRoute } from './slice.ts';

export function establishTradingPost(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  city: CityId,
) {
  const destination = state.cities[city];
  if (!destination) return;
  const posts = (state.trade.posts[city] ??= []);
  if (posts.includes(civ)) return;
  posts.push(civ);
  posts.sort((a, b) => a - b);
  ctx.emit(
    { type: 'TradingPostEstablished', civ, city },
    { tiles: [], civs: [civ], global: false },
  );
}

function blocked(state: Readonly<GameState>, rules: Ruleset, civ: CivId, tile: TileIndex) {
  return Object.values(state.units).some(
    (unit) =>
      unit.tile === tile &&
      unit.owner !== civ &&
      hostile(state, civ, unit.owner) &&
      ['military', 'ship'].includes(unitSlot(rules, unit.type)),
  );
}

export function returnBlockedTraders(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  tile?: TileIndex,
) {
  for (const route of Object.values(state.trade.routes)) {
    const trader = state.units[route.trader];
    if (
      trader &&
      (tile === undefined || tile === trader.tile) &&
      !immune(state, ctx, trader) &&
      blocked(state, ctx.rules, route.owner, trader.tile)
    )
      returnToOrigin(state, ctx, route);
  }
}

function shuttle(state: GameState, ctx: RulesContext<Ruleset>, route: TradeRoute) {
  const unit = state.units[route.trader];
  if (!unit || route.path.length < 2) return;
  const constants = ctx.rules.constants.TRADE;
  let points = constants?.TRADER_SHUTTLE_POINTS ?? 4;
  const entered: TileIndex[] = [];
  while (points > 0) {
    const pos = route.pathPos + route.dir;
    const tile = route.path[pos];
    if (tile === undefined) break;
    const water = isWater(state, tile);
    const cost = water ? (constants?.ROUTE_WATER_STEP ?? 1) : (constants?.ROUTE_LAND_STEP ?? 2);
    if (points < cost || blocked(state, ctx.rules, route.owner, tile)) break;
    points -= cost;
    entered.push(tile);
    route.pathPos = pos;
    if (pos === 0) route.dir = 1;
    else if (pos === route.path.length - 1) route.dir = -1;
    if (!water) addRoad(state, ctx, tile, 'trader');
  }
  moveTrader(state, ctx, unit, entered);
}

export function stepTrade(state: GameState, ctx: RulesContext<Ruleset>) {
  returnBlockedTraders(state, ctx);
  revalidateRoutes(state, ctx);
  const routes = Object.values(state.trade.routes);
  for (const route of routes) shuttle(state, ctx, route);
  for (const route of routes) {
    if (
      state.meta.turn - route.started + 1 >=
      (ctx.rules.constants.TRADE?.TRADING_POST_TURNS ?? 10)
    )
      establishTradingPost(state, ctx, route.owner, route.destination);
  }
}

import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { isWater } from '#rules/map/selectors.ts';
import { allocateId } from '#rules/state/allocate.ts';
import type { CivId, UnitId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { tradeCapacity } from './capacity.ts';
import type { TradeEventPayloads } from './events.ts';
import { cachedLegs, hostile, routePath, storedPathValid, tradeDestination } from './paths.ts';
import type { TradeRoute } from './slice.ts';

type Handler<
  K extends 'StartTradeRoute' | 'ChangeTradeRoute' | 'CancelTradeRoute' | 'RehomeTrader',
> = CommandHandler<CommandOf<K>, Ruleset>;
const scope = (civ: CivId, tiles: TileIndex[] = []) => ({ civs: [civ], tiles, global: false });
const refuse = (reason: string, params: Record<string, number> = {}) =>
  ({ ok: false, reason, params }) as const;
const success = { ok: true } as const;
const citiesOf = (state: Readonly<GameState>, civ: CivId) =>
  Object.values(state.cities).filter(({ owner }) => owner === civ);
const tradersOf = (state: Readonly<GameState>, civ: CivId) =>
  Object.values(state.units).filter(({ owner, type }) => owner === civ && type === 'unit.trader');
const routesOf = (state: Readonly<GameState>, civ: CivId) =>
  Object.values(state.trade.routes).filter(({ owner }) => owner === civ);
const routeOf = (state: Readonly<GameState>, trader: UnitId) =>
  Object.values(state.trade.routes).find((route) => route.trader === trader);

function idleTrader(state: Readonly<GameState>, civ: CivId, id: UnitId) {
  const unit = state.units[id];
  if (
    unit?.owner !== civ ||
    unit.type !== 'unit.trader' ||
    state.civs[civ]?.kind !== 'major' ||
    !state.civs[civ]?.alive
  )
    return refuse('ERR_TRADE_NOT_TRADER');
  if (routeOf(state, id)) return refuse('ERR_TRADE_NOT_IDLE');
  return { ok: true, unit } as const;
}

function unlockedRoute(state: Readonly<GameState>, civ: CivId, id: number) {
  const route = state.trade.routes[id];
  if (route?.owner !== civ) return refuse('ERR_TRADE_NOT_OWN_ROUTE');
  if (state.meta.turn < route.lockedUntil)
    return refuse('ERR_TRADE_LOCKED', { turnsLeft: route.lockedUntil - state.meta.turn });
  return { ok: true, route } as const;
}

export function moveTrader(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  path: TileIndex[],
) {
  if (!path.length) return;
  unit.tile = path.at(-1)!;
  unit.embarked = isWater(state, unit.tile);
  unit.movedTurn = state.meta.turn;
  ctx.emit(
    {
      type: 'UnitMoved',
      unit: unit.id,
      owner: unit.owner,
      path,
      embarked: unit.embarked,
      cause: 'route',
    },
    scope(unit.owner, path),
  );
}

function goHome(state: GameState, ctx: RulesContext<Ruleset>, unit: Unit | undefined) {
  const home = unit?.homeCity == null ? undefined : state.cities[unit.homeCity];
  if (!unit || !home) return;
  if (unit.tile !== home.tile) moveTrader(state, ctx, unit, [home.tile]);
  unit.embarked = false;
}

export function returnToOrigin(state: GameState, ctx: RulesContext<Ruleset>, route: TradeRoute) {
  route.pathPos = 0;
  route.dir = 1;
  goHome(state, ctx, state.units[route.trader]);
}

export function endRoute(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  route: TradeRoute,
  cause: TradeEventPayloads['TradeRouteEnded']['cause'],
  otherCiv: CivId | null = null,
) {
  delete state.trade.routes[route.id];
  if (cause !== 'eliminated') goHome(state, ctx, state.units[route.trader]);
  const { id, owner, origin, destination } = route;
  ctx.emit(
    { type: 'TradeRouteEnded', route: id, owner, origin, destination, cause, otherCiv },
    scope(owner),
  );
}

function planStart(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  command: CommandOf<'StartTradeRoute'>,
) {
  const { civ, unit, destination } = command;
  const trader = idleTrader(state, civ, unit);
  if (!trader.ok) return trader;
  const used = routesOf(state, civ).length;
  const max = tradeCapacity(state, ctx, civ);
  if (used >= max) return refuse('ERR_TRADE_CAPACITY', { used, max });
  const origin = trader.unit.homeCity;
  if (origin == null || state.cities[origin]?.owner !== civ) return refuse('ERR_TRADE_BAD_HOME');
  const plan = tradeDestination(state, ctx.rules, civ, origin, destination);
  return plan.ok ? { ...plan, origin } : refuse(plan.reason, 'params' in plan ? plan.params : {});
}

export const startRoute: Handler<'StartTradeRoute'> = {
  validate: (state, cmd, ctx) => planStart(state, ctx, cmd),
  apply(state, cmd, ctx) {
    const plan = planStart(state, ctx, cmd);
    if (!plan.ok) return;
    const { civ: owner, unit: trader, destination } = cmd;
    const started = state.meta.turn;
    const id = allocateId(state.meta);
    const { origin, path } = plan;
    state.trade.routes[id] = {
      id,
      owner,
      trader,
      origin,
      destination,
      path,
      started,
      lockedUntil: started + (ctx.rules.constants.TRADE?.ROUTE_LOCK_TURNS ?? 10),
      pathPos: 0,
      dir: 1,
    };
    const unit = state.units[trader]!;
    if (unit.order?.kind !== 'automate') unit.order = null;
    const stats = (state.stats[owner] ??= {});
    stats['trade.routes_started'] = (stats['trade.routes_started'] ?? 0) + 1;
    ctx.emit({ type: 'TradeRouteStarted', route: id, owner, origin, destination }, scope(owner));
  },
  legal: (state, civ) =>
    tradersOf(state, civ).flatMap(({ id: unit }) =>
      Object.values(state.cities).map(({ id: destination }) => ({
        type: 'StartTradeRoute',
        civ,
        unit,
        destination,
      })),
    ),
};

function planChange(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  cmd: CommandOf<'ChangeTradeRoute'>,
) {
  const checked = unlockedRoute(state, cmd.civ, cmd.route);
  if (!checked.ok) return checked;
  const { route } = checked;
  const plan = tradeDestination(
    state,
    ctx.rules,
    cmd.civ,
    route.origin,
    cmd.destination,
    route.destination,
  );
  return plan.ok ? { ...plan, route } : refuse(plan.reason, 'params' in plan ? plan.params : {});
}

export const changeRoute: Handler<'ChangeTradeRoute'> = {
  validate: (state, cmd, ctx) => planChange(state, ctx, cmd),
  apply(state, cmd, ctx) {
    const plan = planChange(state, ctx, cmd);
    if (!plan.ok) return;
    const { route, path } = plan;
    route.destination = cmd.destination;
    route.path = path;
    route.started = state.meta.turn;
    route.lockedUntil = route.started + (ctx.rules.constants.TRADE?.ROUTE_LOCK_TURNS ?? 10);
    returnToOrigin(state, ctx, route);
    ctx.emit(
      { type: 'TradeRouteChanged', route: route.id, destination: route.destination },
      scope(route.owner),
    );
  },
  legal: (state, civ) =>
    routesOf(state, civ).flatMap(({ id: route }) =>
      Object.values(state.cities).map(({ id: destination }) => ({
        type: 'ChangeTradeRoute',
        civ,
        route,
        destination,
      })),
    ),
};

export const cancelRoute: Handler<'CancelTradeRoute'> = {
  validate: (state, { civ, route }) => unlockedRoute(state, civ, route),
  apply(state, { route }, ctx) {
    endRoute(state, ctx, state.trade.routes[route]!, 'changed');
  },
  legal: (state, civ) =>
    routesOf(state, civ).map(({ id: route }) => ({ type: 'CancelTradeRoute', civ, route })),
};

export const rehomeTrader: Handler<'RehomeTrader'> = {
  validate(state, { civ, unit, city }) {
    const checked = idleTrader(state, civ, unit);
    if (!checked.ok) return checked;
    return city !== checked.unit.homeCity && state.cities[city]?.owner === civ
      ? success
      : refuse('ERR_TRADE_BAD_HOME');
  },
  apply(state, { unit: id, city }, ctx) {
    const unit = state.units[id]!;
    unit.homeCity = city;
    goHome(state, ctx, unit);
  },
  legal: (state, civ) =>
    tradersOf(state, civ).flatMap(({ id: unit }) =>
      citiesOf(state, civ).map(({ id: city }) => ({ type: 'RehomeTrader', civ, unit, city })),
    ),
};

export function traderNeedsOrders(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
) {
  if (routesOf(state, civ).length >= tradeCapacity(state, ctx, civ)) return [];
  const idle = tradersOf(state, civ).filter((unit) => !unit.order && !routeOf(state, unit.id));
  if (!idle.length) return [];
  const legs = cachedLegs(state, ctx, civ, 'live');
  if (
    !citiesOf(state, civ).some(({ id: origin }) =>
      Object.values(state.cities).some(
        ({ id: destination }) =>
          tradeDestination(state, ctx.rules, civ, origin, destination, undefined, undefined, legs)
            .ok,
      ),
    )
  )
    return [];
  return idle.map(({ id }) => id);
}

export function revalidateRoutes(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const route of Object.values(state.trade.routes)) {
    const partner = state.cities[route.destination]?.owner;
    if (partner !== undefined && hostile(state, route.owner, partner))
      endRoute(state, ctx, route, 'war', partner);
  }
  for (const route of Object.values(state.trade.routes)) {
    const { owner, origin, destination, path } = route;
    if (!storedPathValid(state, ctx.rules, owner, origin, destination, path)) {
      const replacement = routePath(state, ctx.rules, owner, origin, destination);
      if (replacement.ok) {
        route.path = replacement.path;
        returnToOrigin(state, ctx, route);
      } else {
        const enemy = path
          .map((tile) => state.map.tiles[tile]?.owner)
          .find((civ) => civ != null && hostile(state, owner, civ));
        endRoute(state, ctx, route, enemy == null ? 'cityLost' : 'war', enemy ?? null);
      }
    }
  }
}

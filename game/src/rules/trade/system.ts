import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { traderGate } from './capacity.ts';
import { cityLost, plunderOnMove } from './lifecycle.ts';
import {
  cancelRoute,
  changeRoute,
  endRoute,
  rehomeTrader,
  revalidateRoutes,
  startRoute,
} from './routes.ts';
import { returnBlockedTraders, stepTrade } from './shuttle.ts';
import { tradeYields } from './yields.ts';

const system = {
  id: 'trade',
  order: 160,
  commands: {
    StartTradeRoute: startRoute,
    ChangeTradeRoute: changeRoute,
    CancelTradeRoute: cancelRoute,
    RehomeTrader: rehomeTrader,
  },
  reactions: {
    WarDeclared(state, _event, ctx) {
      revalidateRoutes(state, ctx);
      returnBlockedTraders(state, ctx);
    },
    UnitCreated: (state, { tile }, ctx) => returnBlockedTraders(state, ctx, tile),
    UnitMoved(state, { unit, cause, path }, ctx) {
      if (cause === 'expelled' && path.length) returnBlockedTraders(state, ctx, path.at(-1));
      else if (cause !== 'route' && state.units[unit])
        plunderOnMove(state, ctx, state.units[unit]!, path);
    },
    CityTransferred(state, { city, from, to, how }, ctx) {
      cityLost(
        state,
        ctx,
        city,
        state.cities[city]!.tile,
        from,
        to,
        how === 'captured' || how === 'returned',
      );
    },
    CityRemoved(state, { city, owner, tile }, ctx) {
      cityLost(state, ctx, city, tile, owner, owner, false);
      delete state.trade.posts[city];
    },
    UnitRemoved(state, { unit, cause, by }, ctx) {
      const route = Object.values(state.trade.routes).find(({ trader }) => trader === unit);
      if (!route) return;
      if (cause === 'cityLost') endRoute(state, ctx, route, 'cityLost', by);
      else if (cause === 'eliminated') endRoute(state, ctx, route, 'eliminated', route.owner);
      else endRoute(state, ctx, route, 'traderLost', cause === 'plundered' ? by : null);
    },
    CivEliminated(state, { civ }, ctx) {
      for (const route of Object.values(state.trade.routes))
        if (route.owner === civ) endRoute(state, ctx, route, 'eliminated', civ);
    },
  },
  settle: null,
  invariants: [],
  roundSteps: { trade: stepTrade },
  effectProviders: [tradeYields],
  itemGates: [traderGate],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: [typeof tradeYields];
  itemGates: [typeof traderGate];
  blockers: null;
  init: null;
};

export default system;

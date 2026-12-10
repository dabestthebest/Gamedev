import { earned, on } from './check.ts';

export const check = on(['TradeRouteStarted', 'TradeRouteChanged'], (state, _ctx, event) => {
  return earned(
    event.type === 'TradeRouteStarted' ? event.owner : state.trade.routes[event.route]?.owner,
    event.destination,
  );
});

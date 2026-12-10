import { earned, on } from './check.ts';

export const check = on(['TradeRouteStarted', 'TradeRouteChanged'], (state, _ctx, event) => {
  const owner =
    event.type === 'TradeRouteStarted' ? event.owner : state.trade.routes[event.route]?.owner;
  const partner = state.cities[event.destination]?.owner;
  const kind = partner === undefined ? undefined : state.civs[partner]?.kind;
  return partner !== owner && (kind === 'major' || kind === 'cityState')
    ? earned(owner, partner)
    : [];
});

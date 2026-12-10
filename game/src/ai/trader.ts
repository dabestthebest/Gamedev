import type { Command } from '#rules/api.ts';
import type { tradeView } from './tradeView.ts';

type View = ReturnType<typeof tradeView>;
type Option = ReturnType<View['options']>[number];

export function routeScore(view: View, civ: number, option: Option) {
  const { constants: ai, focus } = view;
  const { owner, path, population, yields } = option;
  const focusYield = focus === 'domination' ? 'production' : focus;
  const weighted = Object.entries(yields).reduce((sum, [kind, { total }]) => {
    const weight =
      kind === 'food' && population < ai.ROUTE_SMALL_CITY_POP!
        ? ai.ROUTE_W_FOOD_SMALL!
        : ai[`ROUTE_W_${kind.toUpperCase()}`]!;
    return sum + total * weight * (kind === focusYield ? ai.ROUTE_FOCUS_MULT! : 100);
  }, 0);
  const road = owner === civ && view.withoutRoad(path) ? ai.ROUTE_NO_ROAD_BONUS! : 0;
  const camp = view.campNearby(path, ai.ROUTE_CAMP_RADIUS!) ? ai.ROUTE_CAMP_PENALTY! : 0;
  const quest = view.quest(owner) ? ai.QUEST_BONUS! : 0;
  return weighted + (road + quest - camp) * 100_000;
}

export function planTrader(view: View, civ: number, unit: number): Command[] {
  const { route, turn, constants: ai, war } = view;
  if (route && turn < route.lockedUntil) return [];
  const options = view
    .options()
    .map((option) => ({ ...option, score: routeScore(view, civ, option) }));
  const current = options.find(({ active }) => active);
  const best = options
    .filter(
      ({ active, owner }) =>
        !active && !(war?.target === owner && war.declareTurn - turn <= ai.ROUTE_WAR_HORIZON!),
    )
    .sort((a, b) => b.score - a.score || a.destination - b.destination || a.origin - b.origin)[0];
  if (
    !best ||
    (current &&
      (best.score <= current.score || best.score * 100 < current.score * ai.ROUTE_SWITCH_PCT!))
  )
    return [];
  const { origin, destination } = best;
  if (route && origin === route.origin)
    return [{ type: 'ChangeTradeRoute', civ, route: route.id, destination }];
  return [
    ...(route ? [{ type: 'CancelTradeRoute' as const, civ, route: route.id }] : []),
    ...(origin !== view.home ? [{ type: 'RehomeTrader' as const, civ, unit, city: origin }] : []),
    { type: 'StartTradeRoute', civ, unit, destination },
  ];
}

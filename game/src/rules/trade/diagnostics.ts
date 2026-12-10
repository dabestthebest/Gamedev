import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isWater } from '#rules/map/selectors.ts';
import type { CivId, UnitId } from '#rules/state/ids.ts';
import { tradeCapacity } from './capacity.ts';
import { cachedLegs, hostile, routeLegs, routePath, tradeDestination } from './paths.ts';
import { routeKnowledge } from './selectors.ts';
import { partnerTradeGold, routeYields } from './yields.ts';

export function routeDiagnostics(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  trader: UnitId,
  activeOnly = false,
) {
  const unit = state.units[trader];
  const seat = state.civs[civ];
  if (unit?.owner !== civ || unit.type !== 'unit.trader' || seat?.kind !== 'major' || !seat.alive)
    return [];
  const routes = Object.values(state.trade.routes).filter(({ owner }) => owner === civ);
  const current = routes.find(({ trader: id }) => id === trader);
  const capacity = tradeCapacity(state, ctx, civ);
  const { own, knowledge } = routeKnowledge(state, ctx, civ);
  const legs = cachedLegs(state, ctx, civ, 'observed');
  const destinations = [...knowledge.cities.values()].filter(
    ({ owner }) =>
      owner === civ ||
      ((state.civs[owner]?.kind === 'major' || state.civs[owner]?.kind === 'cityState') &&
        state.diplomacy.pairs[`${Math.min(civ, owner)}:${Math.max(civ, owner)}`]?.met != null),
  );
  return own.flatMap((origin) =>
    destinations
      .filter(
        ({ id }) =>
          id !== origin.id &&
          (!activeOnly || (origin.id === current?.origin && id === current.destination)),
      )
      .map((destination) => {
        const active = origin.id === current?.origin && destination.id === current.destination;
        const row = {
          origin: origin.id,
          destination: destination.id,
          owner: destination.owner,
          active,
        };
        if (
          (!current && routes.length >= capacity) ||
          (current && origin.id !== current.origin && routes.length > capacity)
        )
          return {
            ...row,
            ok: false as const,
            reason: 'ERR_TRADE_CAPACITY',
            params: { used: routes.length, max: capacity },
            suggestedRelay: null,
          };
        const option = active
          ? { ok: true as const, path: current.path }
          : tradeDestination(
              state,
              ctx.rules,
              civ,
              origin.id,
              destination.id,
              undefined,
              knowledge,
              legs,
            );
        if (!option.ok) {
          const suggestedRelay =
            option.reason === 'ERR_TRADE_OUT_OF_RANGE'
              ? (destinations.find(
                  ({ id, owner }) =>
                    id !== origin.id &&
                    id !== destination.id &&
                    !hostile(state, civ, owner) &&
                    !state.trade.posts[id]?.includes(civ) &&
                    routePath(state, ctx.rules, civ, origin.id, destination.id, knowledge, legs, id)
                      .ok,
                )?.id ?? null)
              : null;
          return {
            ...row,
            ...option,
            params: 'params' in option ? option.params : {},
            suggestedRelay,
          };
        }
        const path = [...option.path];
        const turn = state.meta.turn;
        const route = active
          ? current
          : {
              id: -1,
              owner: civ,
              trader,
              origin: origin.id,
              destination: destination.id,
              path,
              started: turn,
              lockedUntil: turn,
              pathPos: 0,
              dir: 1 as const,
            };
        const established = state.trade.posts[destination.id]?.includes(civ);
        return {
          ...row,
          ok: true as const,
          path,
          sea: path.some((tile) => isWater(state, tile)),
          ...routeLegs(state, ctx.rules, civ, path, knowledge),
          yields: routeYields(state, ctx, route, knowledge),
          partnerGold: partnerTradeGold(state, ctx.rules, civ, destination.owner),
          postIn: established
            ? 0
            : Math.max(
                1,
                route.started + (ctx.rules.constants.TRADE?.TRADING_POST_TURNS ?? 10) - turn,
              ),
        };
      }),
  );
}

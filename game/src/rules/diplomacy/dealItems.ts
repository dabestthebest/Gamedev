import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { amenitySurplus } from '#rules/cities/amenities.ts';
import { goldBalance } from '#rules/cities/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, ResourceId } from '#rules/state/ids.ts';
import { resourceVisible } from '#rules/tech/selectors.ts';
import { availableCopies, resourcesOf, runningDeals } from '#rules/tiles/resources.ts';
import { grantsPassage } from './selectors.ts';

export const spareOwnCopies = (
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  giver: CivId,
  resource: ResourceId,
) =>
  (resourcesOf(state, ctx, giver)[resource] ?? 0) -
  runningDeals(state).filter((deal) =>
    deal.items.some(
      ({ from, item }) => from === giver && item.kind === 'resource' && item.resource === resource,
    ),
  ).length;
export const netIncome = (state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) =>
  Math.max(0, Math.floor(goldBalance(state, ctx, civ).total / 10));

export function incomeScale(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const dip = ctx.rules.constants.DIP!;
  return Math.max(
    dip.INCOME_SCALE_MIN!,
    Math.min(dip.INCOME_SCALE_MAX!, netIncome(state, ctx, civ)),
  );
}

export const canGrantBorders = (state: Readonly<GameState>, from: CivId, to: CivId) =>
  !grantsPassage(state, from, to) &&
  [from, to].every((civ) => state.tech.civs[civ]?.known.includes('tech.writing'));

export const canOfferResource = (
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  id: ResourceId,
) =>
  (ctx.rules.records[id]?.class === 'luxury' || ctx.rules.records[id]?.class === 'strategic') &&
  spareOwnCopies(state, ctx, from, id) > 0;

export function resourceValue(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  id: ResourceId,
  receive: boolean,
) {
  const dip = ctx.rules.constants.DIP!;
  const copies = availableCopies(state, ctx, civ)[id] ?? 0;
  const base = 10 * incomeScale(state, ctx, civ) * dip.DEAL_TURNS!;
  if (ctx.rules.records[id]?.class === 'luxury') {
    const value = Math.floor((base * dip.LUX_VALUE_PCT!) / 100);
    if (receive)
      return copies
        ? 0
        : Object.values(state.cities).some(
              (city) => city.owner === civ && amenitySurplus(state, ctx, city) < 0,
            )
          ? Math.floor((value * dip.LUX_SHORT_PCT!) / 100)
          : value;
    return copies > 1 ? value : Math.floor((value * dip.LAST_COPY_PCT!) / 100);
  }
  const need = needsStrategic(state, ctx, civ, id);
  const value = Math.floor((base * dip.STRAT_VALUE_PCT!) / 100);
  if (receive) return need && copies < dip.STRAT_NEED! ? value : 0;
  return copies > dip.STRAT_NEED! ? value : Math.floor((value * dip.LAST_COPY_PCT!) / 100);
}

export function needsStrategic(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  id: ResourceId,
) {
  return (
    resourceVisible(state, ctx.rules, id, civ) &&
    (Object.values(state.units).some(
      (unit) => unit.owner === civ && ctx.rules.records[unit.type]?.resource === id,
    ) ||
      (ctx.rules.order.unit ?? []).some((type) => {
        const row = ctx.rules.records[type];
        return (
          row?.resource === id &&
          typeof row.tech === 'string' &&
          state.tech.civs[civ]?.known.some((tech) => tech === row.tech)
        );
      }))
  );
}

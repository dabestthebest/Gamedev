import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { hasRuleset } from '#rules/culture/effects.ts';
import { baseDistrictType } from '#rules/districts/selectors.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { ItemGate, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';

export function traderCount(state: Readonly<GameState>, civ: CivId) {
  return Object.values(state.units).filter(
    ({ owner, type }) => owner === civ && type === 'unit.trader',
  ).length;
}

export const traderGate: ItemGate = (state, ctx, city, item, mode) => {
  if (item.kind !== 'unit' || item.id !== 'unit.trader' || !hasRuleset(ctx.rules)) return null;
  const owner = state.cities[city]!.owner;
  const max = tradeCapacity(state, { ...ctx, rules: ctx.rules }, owner);
  const owned = traderCount(state, owner);
  if (owned < max) return null;
  return mode === 'complete'
    ? 'blocked'
    : { ok: false, reason: 'ERR_TRADE_TRADER_LIMIT', params: { owned, max } };
};

export function tradeCapacity(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const seat = state.civs[civ];
  if (
    seat?.kind !== 'major' ||
    !seat.alive ||
    !state.tech.civs[civ]?.known.some((tech) => {
      const unlocks = ctx.rules.records[tech]?.unlocks;
      return Array.isArray(unlocks) && unlocks.includes('abl.trade_capacity');
    })
  )
    return 0;
  const cities = new Set(
    Object.values(state.districts.byTile).flatMap(({ city, type, complete }) => {
      const base = baseDistrictType(ctx.rules, type);
      return complete &&
        state.cities[city]?.owner === civ &&
        (base === 'dist.commercial_hub' || base === 'dist.harbor')
        ? [city]
        : [];
    }),
  );
  const extra = (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).reduce(
    (sum, { effect }) =>
      effect.kind === 'tradeRoute.capacity' &&
      effect.scope === 'civ' &&
      !effect.when.length &&
      typeof effect.params.amount === 'number'
        ? sum + effectAppliers['tradeRoute.capacity']({ amount: effect.params.amount })
        : sum,
    0,
  );
  return (ctx.rules.constants.TRADE?.TRADE_BASE_CAPACITY ?? 1) + cities.size + extra;
}

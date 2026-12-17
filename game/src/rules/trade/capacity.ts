import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { hasRuleset } from '#rules/culture/effects.ts';
import {
  activeDistricts,
  activeDistrictTypes,
  baseDistrictType,
} from '#rules/districts/selectors.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { ItemGate, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { breakdownPart } from '#rules/tiles/selectors.ts';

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
  return tradeCapacityBreakdown(state, ctx, civ).total;
}

export function tradeCapacityBreakdown(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
) {
  const parts: ReturnType<typeof breakdownPart>[] = [];
  const seat = state.civs[civ];
  if (
    seat?.kind !== 'major' ||
    !seat.alive ||
    !state.tech.civs[civ]?.known.some((tech) => {
      const unlocks = ctx.rules.records[tech]?.unlocks;
      return Array.isArray(unlocks) && unlocks.includes('abl.trade_capacity');
    })
  )
    return { unit: 'integer' as const, total: 0, parts };
  parts.push(
    breakdownPart('BD_TRADE_CAP_BASE', ctx.rules.constants.TRADE?.TRADE_BASE_CAPACITY ?? 1),
  );
  const cities = new Set<number>();
  for (const { city, type, complete } of Object.values(state.districts.byTile)) {
    if (!complete || state.cities[city]?.owner !== civ || cities.has(city)) continue;
    const base = baseDistrictType(ctx.rules, type);
    if (base !== 'dist.commercial_hub' && base !== 'dist.harbor') continue;
    cities.add(city);
    parts.push({
      ...breakdownPart('BD_TRADE_CAP_CITY', 1, 'add'),
      params: { city, district: type },
    });
  }
  for (const city of cities) {
    const types = activeDistrictTypes(state, ctx.rules, city);
    for (const { type } of activeDistricts(state, ctx.rules, city)) {
      for (const effect of (ctx.rules.records[type]?.effects ?? []) as Effect[]) {
        const { amount } = effect.params;
        if (
          effect.kind !== 'tradeRoute.capacity' ||
          effect.scope !== 'thisCity' ||
          typeof amount !== 'number' ||
          !effect.when.every(
            ({ kind, params }) =>
              kind === 'hasDistrict' &&
              typeof params.district === 'string' &&
              conditionEvaluators.hasDistrict({ district: params.district }, types),
          )
        )
          continue;
        parts.push(
          breakdownPart(type, effectAppliers['tradeRoute.capacity']({ amount }), 'add', {
            kind: 'district',
            id: type,
            civ,
            city,
          }),
        );
      }
    }
  }
  for (const { effect, source } of ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? [])
    if (
      effect.kind === 'tradeRoute.capacity' &&
      effect.scope === 'civ' &&
      !effect.when.length &&
      typeof effect.params.amount === 'number'
    )
      parts.push(
        breakdownPart(
          source.id,
          effectAppliers['tradeRoute.capacity']({ amount: effect.params.amount }),
          'add',
          source,
        ),
      );
  return {
    unit: 'integer' as const,
    total: parts.reduce((sum, { value }) => sum + value, 0),
    parts,
  };
}

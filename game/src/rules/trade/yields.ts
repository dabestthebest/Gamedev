import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { hasRuleset, policyEffects } from '#rules/culture/effects.ts';
import { civEraIndex } from '#rules/culture/policies.ts';
import {
  activeDistrictTypes,
  baseDistrictType,
  districtActive,
} from '#rules/districts/selectors.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { ActiveEffect, Effect, EffectProvider } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isWater, neighbours } from '#rules/map/selectors.ts';
import type { CityId, CivId, DistrictTypeId } from '#rules/state/ids.ts';
import type { YieldAmounts } from '#rules/tiles/events.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import type { TradeRoute } from './slice.ts';
import type { RouteKnowledge } from './paths.ts';

type Yield = keyof YieldAmounts;
const yields = ['food', 'production', 'science', 'culture', 'faith', 'gold'] as const;
const districts = {
  'dist.campus': ['food', 'science'],
  'dist.holy_site': ['food', 'faith'],
  'dist.theater_square': ['food', 'culture'],
  'dist.entertainment_complex': ['food', 'food'],
  'dist.encampment': ['production', 'production'],
  'dist.commercial_hub': ['production', 'gold'],
  'dist.harbor': ['production', 'gold'],
  'dist.industrial_zone': ['production', 'production'],
} as const;

function originWonderEffects(
  state: Readonly<GameState>,
  rules: Ruleset,
  route: TradeRoute,
): ActiveEffect[] {
  const id = 'nw.cerro_de_potosi';
  if (
    !state.world.naturalWonders[id]?.tiles.some((tile) =>
      neighbours(state, tile).some((at) => state.map.tiles[at]?.city === route.origin),
    )
  )
    return [];
  const effects = rules.records[id]?.effects as Effect[] | undefined;
  return (effects ?? []).map((effect) => ({
    effect,
    source: { kind: 'naturalWonder', id, civ: route.owner, city: route.origin },
  }));
}

export function routeYields(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  route: TradeRoute,
  knowledge?: Pick<RouteKnowledge, 'cities'> & {
    districtTypes: (city: CityId) => readonly DistrictTypeId[];
  },
) {
  const { rules } = ctx;
  const destination = knowledge
    ? knowledge.cities.get(route.destination)
    : state.cities[route.destination];
  const domestic = destination?.owner === route.owner;
  const parts: Partial<Record<Yield, ReturnType<typeof breakdownPart>[]>> = {};
  const add = (
    yieldKind: Yield,
    label: string,
    amount: number,
    params: Record<string, number | string> = {},
  ) => {
    if (amount)
      (parts[yieldKind] ??= []).push({
        ...breakdownPart(label, amount, label === 'BD_TRADE_BASE' ? 'base' : 'add'),
        params,
      });
  };
  const constants = rules.constants.TRADE;
  if (destination && state.cities[route.origin]) {
    if (domestic) {
      add('food', 'BD_TRADE_BASE', constants?.DOM_BASE_FOOD ?? 10);
      add('production', 'BD_TRADE_BASE', constants?.DOM_BASE_PRODUCTION ?? 10);
    } else add('gold', 'BD_TRADE_BASE', constants?.INTL_BASE_GOLD ?? 30);
    let specialties = 0;
    const types = knowledge
      ? knowledge.districtTypes(destination.id)
      : Object.values(state.districts.byTile).flatMap((district) =>
          district.city === destination.id && districtActive(state, rules, district)
            ? [district.type]
            : [],
        );
    for (const id of types) {
      if (rules.records[id]?.specialty === true) specialties++;
      const type = baseDistrictType(rules, id) as keyof typeof districts;
      const match = districts[type];
      if (!match) continue;
      const amount = domestic
        ? (constants?.DOM_DISTRICT_YIELD ?? 10)
        : type === 'dist.commercial_hub'
          ? (constants?.INTL_HUB_GOLD ?? 30)
          : type === 'dist.harbor'
            ? (constants?.INTL_HARBOR_GOLD ?? 30)
            : (constants?.INTL_DISTRICT_YIELD ?? 10);
      add(match[domestic ? 0 : 1], 'BD_TRADE_DISTRICT', amount, { district: type });
    }
    const era = civEraIndex(state, rules, route.owner);
    if (domestic && era >= (constants?.DOM_ERA_BONUS_ERA ?? 3)) {
      for (const kind of ['food', 'production'] as const)
        add(kind, 'BD_TRADE_ERA', constants?.DOM_ERA_BONUS ?? 10, { era });
    }
    if (!domestic) {
      if (route.path.some((tile) => isWater(state, tile)))
        add('gold', 'BD_TRADE_SEA', constants?.INTL_SEA_GOLD ?? 20);
      const path = new Set(route.path);
      const count = (
        knowledge ? [...knowledge.cities.values()] : Object.values(state.cities)
      ).filter(
        ({ id, tile }) =>
          id !== route.origin && path.has(tile) && state.trade.posts[id]?.includes(route.owner),
      ).length;
      add('gold', 'BD_TRADE_POSTS', count * (constants?.INTL_POST_GOLD ?? 10), { count });
      add('gold', 'BD_TRADE_ERA', era * (constants?.INTL_ERA_GOLD ?? 10), { era });
    }
    const local = policyEffects(state, ctx, { kind: 'city', city: route.origin });
    const originDistricts = activeDistrictTypes(state, rules, route.origin);
    const effects = collectEffects(
      state,
      ctx,
      { kind: 'civ', civ: route.owner },
      {
        content: () => [...local, ...originWonderEffects(state, rules, route)],
        providers: ctx.providedEffects ? [ctx.providedEffects] : [],
        testCondition: ({ kind, params }) =>
          kind === 'hasDistrict' &&
          typeof params.district === 'string' &&
          conditionEvaluators.hasDistrict({ district: params.district }, originDistricts),
      },
    );
    for (const { effect, source } of effects) {
      const { routeKind, partner, partnerCiv, yield: kind, amount, per } = effect.params;
      if (
        effect.kind !== 'tradeRoute.yield' ||
        (routeKind !== 'any' && routeKind !== (domestic ? 'domestic' : 'international')) ||
        (partner !== undefined &&
          partner !== 'any' &&
          partner !== state.civs[destination.owner]?.kind) ||
        (partnerCiv != null && partnerCiv !== destination.owner) ||
        typeof amount !== 'number'
      )
        continue;
      const yieldKind = yields.find((entry) => entry === kind);
      const value = effectAppliers['tradeRoute.yield'](
        { amount, per: per === 'destSpecialtyDistrict' ? per : 'route' },
        specialties,
      );
      if (yieldKind && value)
        (parts[yieldKind] ??= []).push(breakdownPart(source.id, value, 'add', source));
    }
  }
  return Object.fromEntries(
    yields.map((kind) => {
      const entries = parts[kind] ?? [breakdownPart('BD_TRADE_BASE', 0)];
      const total = entries.reduce((sum, { value }) => sum + value, 0);
      if (total < 0) entries.push(breakdownPart('BD_TRADE_CLAMP', -total, 'clamp'));
      return [kind, breakdown('T10', entries)];
    }),
  ) as Record<Yield, ReturnType<typeof breakdown>>;
}

function routeEffect(
  route: TradeRoute,
  city: CityId,
  civ: CivId,
  kind: Yield,
  amount: number,
): ActiveEffect {
  return {
    source: { kind: 'tradeRoute', id: `route:${route.id}`, city, civ },
    effect: { kind: 'yield.flat', scope: 'thisCity', params: { yield: kind, amount }, when: [] },
  };
}

export function partnerTradeGold(
  state: Readonly<GameState>,
  rules: Ruleset,
  owner: CivId,
  partner: CivId,
) {
  return owner !== partner && state.civs[partner]?.kind === 'major'
    ? (rules.constants.TRADE?.INCOMING_ROUTE_GOLD ?? 20)
    : 0;
}

export const tradeYields: EffectProvider = (state, ctx, target) => {
  if (target.kind !== 'city' || !hasRuleset(ctx.rules)) return [];
  const rules = ctx.rules;
  const city = state.cities[target.city];
  if (!city) return [];
  return Object.values(state.trade.routes).flatMap((route) => {
    if (route.origin === city.id && route.owner === city.owner) {
      const totals = routeYields(state, { ...ctx, rules }, route);
      return yields.flatMap((kind) =>
        totals[kind].total
          ? [routeEffect(route, city.id, city.owner, kind, totals[kind].total)]
          : [],
      );
    }
    const incoming =
      route.destination === city.id && partnerTradeGold(state, rules, route.owner, city.owner);
    if (incoming) return [routeEffect(route, city.id, city.owner, 'gold', incoming)];
    return [];
  });
};

import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isWater, isWorkable } from '#rules/map/selectors.ts';
import type { CivId, ResourceId } from '#rules/state/ids.ts';
import { resourceVisible } from '#rules/tech/selectors.ts';

export function isSource(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  at: TileIndex,
  civ: CivId,
) {
  const tile = state.map.tiles[at];
  if (
    tile?.owner !== civ ||
    !tile.resource ||
    !resourceVisible(state, ctx.rules, tile.resource, civ)
  )
    return false;
  const city = tile.city === null ? null : state.cities[tile.city];
  if (city?.owner === civ && city.tile === at) return true;
  if (!tile.improvement || tile.pillaged || !isWorkable(state, at)) return false;
  const resource = ctx.rules.records[tile.resource]!;
  return (
    tile.improvement === (isWater(state, at) ? resource.waterImprovement : resource.landImprovement)
  );
}

export function resourcesOf(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const counts: Partial<Record<ResourceId, number>> = Object.fromEntries(
    (ctx.rules.order.res ?? []).map((id) => [id, 0]),
  );
  for (const [at, { resource }] of state.map.tiles.entries())
    if (resource && isSource(state, ctx, at, civ)) counts[resource] = (counts[resource] ?? 0) + 1;
  return counts;
}

export function availableCopies(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
) {
  const counts = resourcesOf(state, ctx, civ);
  const deals = runningDeals(state);
  const sources = new Map([[civ, { ...counts }]]);
  for (const deal of deals) {
    if (deal.a !== civ && deal.b !== civ) continue;
    for (const { from, item } of deal.items) {
      if (item.kind !== 'resource') continue;
      const own = sources.get(from) ?? resourcesOf(state, ctx, from);
      sources.set(from, own);
      const id = item.resource;
      if (resourceDelivered(deals, deal.id, from, id, own[id] ?? 0))
        counts[id] = (counts[id] ?? 0) + (from === civ ? -1 : 1);
    }
  }
  const effects = collectEffects(
    state,
    ctx,
    { kind: 'civ', civ },
    {
      content: () => [],
      providers: [(s, c, target) => c.providedEffects?.(s, c, target) ?? []],
      testCondition: () => false,
    },
  );
  for (const { effect } of effects) {
    const { resource, count } = effect.params;
    if (
      effect.kind !== 'resource.copy' ||
      effect.scope !== 'civ' ||
      typeof resource !== 'string' ||
      typeof count !== 'number' ||
      !Object.hasOwn(counts, resource)
    )
      continue;
    const id = resource as ResourceId;
    counts[id] = counts[id]! + (effectAppliers['resource.copy']({ resource: id, count }, id) ?? 0);
  }
  for (const id of Object.keys(counts) as ResourceId[]) counts[id] = Math.max(0, counts[id]!);
  return counts;
}

export const runningDeals = (state: Readonly<GameState>) =>
  Object.values(state.diplomacy.deals).filter(
    (deal) => deal.start <= state.meta.turn && deal.end > state.meta.turn,
  );

export function resourceDelivered(
  deals: ReturnType<typeof runningDeals>,
  id: number,
  giver: CivId,
  resource: ResourceId,
  sources: number,
) {
  return (
    deals.filter(
      (candidate) =>
        candidate.id < id &&
        candidate.items.some(
          ({ from, item }) =>
            from === giver && item.kind === 'resource' && item.resource === resource,
        ),
    ).length < sources
  );
}

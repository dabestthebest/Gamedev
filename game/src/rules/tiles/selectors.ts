import { hexRing, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { EffectSource } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import {
  baseTileValue,
  hasFreshWater,
  isCoastal,
  isImpassableTerrain,
  neighbours,
} from '#rules/map/selectors.ts';
import type { CivId, TechId } from '#rules/state/ids.ts';
import { resourceVisible } from '#rules/tech/selectors.ts';
import { fogState, observedTile, seenTile } from '#rules/visibility/selectors.ts';
import type { YieldAmounts } from './events.ts';
import { removableFeatureAbility } from './sites.ts';

type Yield = keyof YieldAmounts;
const yields: readonly Yield[] = ['food', 'production', 'gold', 'science', 'culture', 'faith'];

export interface BreakdownPart {
  op: 'base' | 'add' | 'clamp';
  label: string;
  params: Record<string, number | string>;
  value: number;
  pct: null;
  source: EffectSource | null;
}

export function breakdownPart(
  label: string,
  value: number,
  op: BreakdownPart['op'] = 'base',
  source: EffectSource | null = null,
): BreakdownPart {
  return { op, label, params: {}, value, pct: null, source };
}

export function breakdown(unit: 'T10' | 'Q4', parts: BreakdownPart[]) {
  return { unit, total: parts.reduce((sum, part) => sum + part.value, 0), parts };
}

export { resourceVisible };
export { availableCopies, resourcesOf } from './resources.ts';

export function tileYield(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  tile: TileIndex,
  civ: CivId,
  mode: 'worked' | 'cityCenter' = 'worked',
  fog: 'visible' | 'fogged' | 'unexplored' = 'visible',
) {
  const t = observedTile(state, civ, tile, fog);
  const rules = ctx.rules;
  const center = mode === 'cityCenter';
  const improvement = center || t?.pillaged ? null : (t?.improvement ?? null);
  const known = state.tech.civs[civ]?.known ?? [];
  const district =
    fog === 'visible' ? state.districts.byTile[tile]?.type : seenTile(state, civ, tile)?.district;
  const wonder =
    fog === 'visible'
      ? state.wonders.sites[tile] ||
        Object.values(state.wonders.built).some((site) => site.tile === tile)
      : seenTile(state, civ, tile)?.wonder;
  const workable =
    !!t &&
    !wonder &&
    !isImpassableTerrain(t) &&
    (center || !district || district === 'dist.city_center');
  const parts = workable
    ? [
        t.terrain,
        t.relief === 'hills' ? 'ter.hills' : null,
        center && t.feature && Object.hasOwn(removableFeatureAbility, t.feature) ? null : t.feature,
        t.resource && resourceVisible(state, rules, t.resource, civ) ? t.resource : null,
        improvement,
        ...(improvement
          ? (rules.order.abl ?? []).filter(
              (id) =>
                rules.records[id]?.improvement === improvement &&
                known.includes(rules.records[id]?.tech as TechId),
            )
          : []),
      ].filter((id): id is NonNullable<typeof id> => id !== null)
    : [];
  const effects =
    workable && fog === 'visible'
      ? collectEffects(
          state,
          ctx,
          { kind: 'tile', tile, civ },
          {
            content: () => [],
            providers: [(s, c, target) => c.providedEffects?.(s, c, target) ?? []],
            testCondition: ({ kind, params }) =>
              kind === 'tile.improvement' &&
              improvement !== null &&
              params.improvement === improvement,
          },
        )
      : [];
  const nearbyWonders = new Set<string>(
    neighbours(state, tile).flatMap((at) => {
      const adjacent = observedTile(
        state,
        civ,
        at,
        fog === 'visible' ? 'visible' : fogState(state, ctx, civ, at),
      );
      return adjacent?.naturalWonder && adjacent.naturalWonder !== t?.naturalWonder
        ? [adjacent.naturalWonder]
        : [];
    }),
  );
  const wonderYields = workable
    ? (rules.order.nw ?? []).flatMap((id) => {
        const row = rules.records[id];
        const kind =
          t.naturalWonder === id ? 'tileYields' : nearbyWonders.has(id) ? 'adjacentYields' : null;
        return row && kind ? [{ id, amounts: row[kind] as YieldAmounts }] : [];
      })
    : [];
  const forYield = (kind: Yield) => {
    const values = parts.flatMap((id) => {
      const amount = (rules.records[id]?.yields as Partial<YieldAmounts> | undefined)?.[kind];
      return amount ? [breakdownPart(id, amount)] : [];
    });
    for (const { id, amounts } of wonderYields) {
      let amount = amounts[kind] ?? 0;
      if (id === 'nw.torres_del_paine') {
        const terrain = rules.records[t!.terrain]?.yields as Partial<YieldAmounts> | undefined;
        const hills = rules.records['ter.hills']?.yields as Partial<YieldAmounts> | undefined;
        amount += (terrain?.[kind] ?? 0) + (t!.relief === 'hills' ? (hills?.[kind] ?? 0) : 0);
      }
      if (amount)
        values.push(
          breakdownPart(id, amount, 'add', { kind: 'naturalWonder', id, civ: null, city: null }),
        );
    }
    for (const { effect, source } of effects) {
      if (effect.kind !== 'yield.flat' || typeof effect.params.amount !== 'number') continue;
      const targetYield = effect.params.yield;
      if (targetYield !== kind) continue;
      const amount = effectAppliers['yield.flat'](
        { yield: targetYield, amount: effect.params.amount },
        kind,
      );
      if (amount !== null) values.push(breakdownPart(source.id, amount, 'add', source));
    }
    const total = breakdown('T10', values).total;
    if (total < 0) values.push(breakdownPart('clamp', -total, 'clamp'));
    return breakdown('T10', values);
  };
  return Object.fromEntries(yields.map((kind) => [kind, forYield(kind)])) as Record<
    Yield,
    ReturnType<typeof forYield>
  >;
}

export function siteValue(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  tile: TileIndex,
  fog = (at: TileIndex) => fogState(state, ctx, civ, at),
) {
  const { width, height } = state.map;
  const view = (at: TileIndex) => observedTile(state, civ, at, fog(at));
  const land = view(tile);
  if (!land) return { unit: 'integer' as const, total: 0, parts: [] };
  const origin = toAxial(tileOffset(tile, width));
  const parts = [1, 2, 3].map((radius) => {
    const weight = 4 - radius;
    const tiles = hexRing(origin, radius).flatMap((hex) => {
      const at = tileIndex(toOffset(hex), width, height);
      return at === null ? [] : [view(at)];
    });
    const score = tiles.reduce((sum, known) => {
      if (!known) return sum;
      const resource =
        known.resource && resourceVisible(state, ctx.rules, known.resource, civ)
          ? known.resource
          : null;
      return sum + baseTileValue(ctx.rules, { ...known, resource });
    }, 0);
    const unknown = tiles.filter((known) => !known).length;
    return breakdownPart(
      `Ring ${radius} tiles ×${weight}${unknown ? ` · ${unknown} unknown (0)` : ''}`,
      score * weight,
    );
  });
  if (hasFreshWater(state, tile, view)) parts.push(breakdownPart('Fresh water', 30));
  if (isCoastal(state, tile, view)) parts.push(breakdownPart('Coastal', 15));
  if (land.relief === 'hills') parts.push(breakdownPart('Hills', 10));
  return {
    unit: 'integer' as const,
    total: parts.reduce((sum, part) => sum + part.value, 0),
    parts,
  };
}

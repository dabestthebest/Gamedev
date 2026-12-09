import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { EffectSource } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isPassable } from '#rules/map/selectors.ts';
import type { CivId, ResourceId, TechId } from '#rules/state/ids.ts';
import type { YieldAmounts } from './events.ts';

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

export function resourceVisible(
  state: Readonly<GameState>,
  rules: Ruleset,
  resource: ResourceId,
  civ: CivId,
) {
  const row = rules.records[resource];
  if (!row) return false;
  const tech = row.revealTech;
  return (
    typeof tech !== 'string' || (state.tech.civs[civ]?.known.includes(tech as TechId) ?? false)
  );
}

export function tileYield(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  tile: TileIndex,
  civ: CivId,
) {
  const t = state.map.tiles[tile];
  const rules = ctx.rules;
  const improvement = t?.pillaged ? null : (t?.improvement ?? null);
  const known = state.tech.civs[civ]?.known ?? [];
  const district = state.districts.byTile[tile];
  const workable =
    !!t && isPassable(state, tile) && (!district || district.type === 'dist.city_center');
  const parts = workable
    ? [
        t.terrain,
        t.relief === 'hills' ? 'ter.hills' : null,
        t.feature,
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
  const effects = workable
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
  const forYield = (kind: Yield) => {
    const values = parts.flatMap((id) => {
      const amount = (rules.records[id]?.yields as Partial<YieldAmounts> | undefined)?.[kind];
      return amount ? [breakdownPart(id, amount)] : [];
    });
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

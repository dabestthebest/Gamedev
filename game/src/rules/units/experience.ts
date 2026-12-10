import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { Unit } from '#rules/state/types.ts';
import { XP_THRESHOLDS } from './promotions.ts';

export function previewUnitXp(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  base: number,
) {
  const kind = state.civs[unit.owner]?.kind;
  if (kind === 'cityState' || kind === 'barbarian') return unit.xp;
  const bonus = (ctx.providedEffects?.(state, ctx, { kind: 'unit', unit: unit.id }) ?? []).reduce(
    (total, { effect }) =>
      total +
      (effect.kind === 'xp.pct' && !effect.when.length && typeof effect.params.pct === 'number'
        ? effect.params.pct
        : 0),
    0,
  );
  return Math.min(
    ctx.rules.constants.UNIT?.XP_MAX ?? 100,
    unit.xp + Math.floor((base * (100 + unit.xpBonusPct + bonus)) / 100),
  );
}

export function grantUnitXp(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  base: number,
) {
  const before = unit.xp;
  unit.xp = previewUnitXp(state, ctx, unit, base);
  if (XP_THRESHOLDS.some((threshold) => before < threshold && unit.xp >= threshold))
    ctx.emit(
      { type: 'PromotionAvailable', unit: unit.id },
      { tiles: [unit.tile], civs: [unit.owner], global: false },
    );
}

export function grantPromotionLevel(state: GameState, ctx: RulesContext<Ruleset>, unit: Unit) {
  const next = XP_THRESHOLDS.find((threshold) => threshold > unit.xp);
  if (!state.units[unit.id] || next === undefined) return;
  unit.xp = next;
  ctx.emit(
    { type: 'PromotionAvailable', unit: unit.id },
    { tiles: [unit.tile], civs: [unit.owner], global: false },
  );
}

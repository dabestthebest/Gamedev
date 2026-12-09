import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { Unit } from '#rules/state/types.ts';
import { XP_THRESHOLDS } from './promotions.ts';

export function grantUnitXp(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  base: number,
) {
  const kind = state.civs[unit.owner]?.kind;
  if (kind === 'cityState' || kind === 'barbarian') return;
  const bonus = (ctx.providedEffects?.(state, ctx, { kind: 'unit', unit: unit.id }) ?? []).reduce(
    (total, { effect }) =>
      total +
      (effect.kind === 'xp.pct' && !effect.when.length && typeof effect.params.pct === 'number'
        ? effect.params.pct
        : 0),
    0,
  );
  const before = unit.xp;
  unit.xp = Math.min(
    ctx.rules.constants.UNIT?.XP_MAX ?? 100,
    before + Math.floor((base * (100 + unit.xpBonusPct + bonus)) / 100),
  );
  if (XP_THRESHOLDS.some((threshold) => before < threshold && unit.xp >= threshold))
    ctx.emit(
      { type: 'PromotionAvailable', unit: unit.id },
      { tiles: [unit.tile], civs: [unit.owner], global: false },
    );
}

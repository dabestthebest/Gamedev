import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf } from '#rules/_generated/registry.ts';
import type { CommandHandler, Refusal } from '#rules/engine/types.ts';
import type { PromotionId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { healUnit } from './healing.ts';

export const XP_THRESHOLDS = [10, 30, 60, 100] as const;
const refuse = (reason: string): Refusal => ({ ok: false, reason, params: {} });

const pending = (unit: Unit) =>
  XP_THRESHOLDS.filter((threshold) => unit.xp >= threshold).length - unit.promotions.length;

function eligible(rules: Ruleset, unit: Unit, id: PromotionId) {
  const row = rules.records[id];
  const unitClass = rules.records[unit.type]?.class;
  const requires = row?.requires;
  return (
    row !== undefined &&
    row.class === unitClass &&
    !unit.promotions.includes(id) &&
    Array.isArray(requires) &&
    (requires.length === 0 || unit.promotions.some((previous) => requires.includes(previous)))
  );
}

export const promote: CommandHandler<CommandOf<'Promote'>, Ruleset> = {
  validate(state, { unit: id, promotion }, { rules }) {
    const unit = state.units[id]!;
    const unitClass = rules.records[unit.type]?.class;
    if (
      typeof unitClass !== 'string' ||
      rules.records[unitClass]?.military !== true ||
      pending(unit) <= 0
    )
      return refuse('ERR_UNITS_NO_PROMOTION');
    if (unit.moves <= 0) return refuse('ERR_UNITS_NO_MOVES');
    return eligible(rules, unit, promotion) ? { ok: true } : refuse('ERR_UNITS_PROMOTION_INVALID');
  },
  apply(state, { unit: id, promotion }, ctx) {
    const unit = state.units[id]!;
    unit.promotions.push(promotion);
    healUnit(state, ctx, unit, ctx.rules.constants.UNIT?.PROMOTION_HEAL ?? 50);
    unit.moves = 0;
    unit.order = null;
    ctx.emit(
      { type: 'UnitPromoted', unit: id, promotion },
      {
        tiles: [unit.tile],
        civs: [unit.owner],
        global: false,
      },
    );
  },
  legal(state, civ, { rules }) {
    return Object.values(state.units)
      .filter((unit) => unit.owner === civ && unit.moves > 0 && pending(unit) > 0)
      .flatMap((unit) =>
        ((rules.order.promo ?? []) as readonly PromotionId[])
          .filter((id) => eligible(rules, unit, id))
          .map((promotion) => ({ type: 'Promote', civ, unit: unit.id, promotion })),
      );
  },
};

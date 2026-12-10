import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf } from '#rules/_generated/registry.ts';
import type { CommandHandler } from '#rules/engine/types.ts';
import type { Unit } from '#rules/state/types.ts';

type Order = CommandOf<'SetUnitOrder'>['order'];
const orders = ['none', 'skip', 'sleep', 'explore', 'automate'] as const;

function accepts(rules: Ruleset, unit: Unit, order: Order) {
  switch (order) {
    case 'none':
    case 'skip':
    case 'sleep':
      return true;
    case 'automate':
      return unit.type === 'unit.builder' || unit.type === 'unit.trader';
    case 'explore': {
      const row = rules.records[unit.type];
      return row?.class === 'uclass.recon' || row?.domain === 'naval';
    }
    default:
      return false;
  }
}

export const setUnitOrder: CommandHandler<CommandOf<'SetUnitOrder'>, Ruleset> = {
  validate(state, { civ, unit, order }, { rules }) {
    const target = state.units[unit];
    return target?.owner === civ && accepts(rules, target, order)
      ? { ok: true }
      : { ok: false, reason: 'ERR_UNITS_ORDER_INVALID', params: {} };
  },
  apply(state, { civ, unit, order }, ctx) {
    const target = state.units[unit]!;
    const from = target.order?.kind ?? 'none';
    if (from === order && order !== 'skip') return;
    target.order =
      order === 'none'
        ? null
        : order === 'skip'
          ? { kind: order, turn: state.meta.turn }
          : { kind: order };
    ctx.emit(
      { type: 'UnitOrderChanged', unit, from, order },
      { tiles: [target.tile], civs: [civ], global: false },
    );
  },
  legal: (state, civ, { rules }) =>
    Object.values(state.units)
      .filter(({ owner }) => owner === civ)
      .flatMap((unit) =>
        orders
          .filter((order) => accepts(rules, unit, order))
          .map((order) => ({ type: 'SetUnitOrder', civ, unit: unit.id, order })),
      ),
};

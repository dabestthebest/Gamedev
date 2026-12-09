import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf } from '#rules/_generated/registry.ts';
import type { CommandHandler } from '#rules/engine/types.ts';

const traderOrders = ['none', 'skip', 'sleep', 'automate'] as const;

export const setUnitOrder: CommandHandler<CommandOf<'SetUnitOrder'>, Ruleset> = {
  validate(state, { civ, unit, order }) {
    const target = state.units[unit];
    return target?.owner === civ &&
      target.type === 'unit.trader' &&
      traderOrders.some((supported) => supported === order)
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
  legal: (state, civ) =>
    Object.values(state.units)
      .filter(({ owner, type }) => owner === civ && type === 'unit.trader')
      .flatMap(({ id: unit }) =>
        traderOrders.map((order) => ({ type: 'SetUnitOrder', civ, unit, order })),
      ),
};

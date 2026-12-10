import { mulDivFloor } from '#core/fixed.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { removeUnit, transferUnit } from '#rules/engine/units.ts';
import { isPassable, isWater } from '#rules/map/selectors.ts';
import { canEmbark, canEnterOcean } from '#rules/movement/naval.ts';
import { atWar, canEnterTerritory } from '#rules/movement/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { breakdownPart } from '#rules/tiles/selectors.ts';
import { hasStackSlot, unitSlot } from '#rules/units/placement.ts';
import { suzerainOf } from './suzerain.ts';

const military = (state: Readonly<GameState>, rules: Ruleset, civ: CivId) =>
  Object.values(state.units)
    .filter(
      ({ owner, type }) => owner === civ && ['military', 'ship'].includes(unitSlot(rules, type)),
    )
    .sort((a, b) => a.id - b.id);

export function levyPrice(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  cityState: CivId,
) {
  const cs = ctx.rules.constants.CS!;
  const parts = military(state, ctx.rules, cityState).map(({ id, type }) => ({
    ...breakdownPart('BD_LEVY_UNIT', Number(ctx.rules.records[type]?.cost ?? 0), 'add'),
    params: { unit: id, unitType: type },
  }));
  const sum = parts.reduce((n, part) => n + part.value, 0);
  const pct = cs.CS_LEVY_GOLD_PCT! - 100;
  const scaled = mulDivFloor(sum, 100 + pct, 1000) * 10;
  const min = cs.CS_LEVY_MIN_GOLD!;
  return {
    unit: 'T10' as const,
    total: Math.max(min, scaled),
    parts: [
      ...parts,
      ...(pct ? [{ ...breakdownPart('BD_LEVY_PCT', scaled - sum), op: 'pct' as const, pct }] : []),
      ...(min > scaled ? [breakdownPart('BD_LEVY_MIN', min - scaled, 'clamp')] : []),
    ],
  };
}

function relocate(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  rank: (tile: number) => number,
  landOnly: boolean,
) {
  const from = unit.tile;
  const offset = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  const origin = offset(from);
  const ship = unitSlot(ctx.rules, unit.type) === 'ship';
  const at = state.map.tiles
    .flatMap((tile, i) =>
      i !== from &&
      Number.isFinite(rank(i)) &&
      isPassable(state, i) &&
      (!isWater(state, i) || (!landOnly && (ship || canEmbark(state, unit)))) &&
      (tile.terrain !== 'ter.ocean' || canEnterOcean(state, unit, ship)) &&
      canEnterTerritory(state, unit.owner, tile.owner) &&
      !Object.values(state.cities).some((city) => city.tile === i && city.owner !== unit.owner) &&
      hasStackSlot(state, ctx.rules, unit.owner, unit.type, i)
        ? [{ i, priority: rank(i), distance: hexDistance(origin, offset(i)) }]
        : [],
    )
    .sort((a, b) => a.priority - b.priority || a.distance - b.distance || a.i - b.i)[0]?.i;
  if (at === undefined) {
    removeUnit(state, ctx, unit, 'expired', null);
    return;
  }
  unit.tile = at;
  unit.embarked = isWater(state, at) && !ship;
  ctx.emit(
    {
      type: 'UnitMoved',
      unit: unit.id,
      owner: unit.owner,
      path: [from, at],
      embarked: unit.embarked,
      cause: 'expelled',
    },
    { tiles: [from, at], civs: [unit.owner], global: false },
  );
}

export const levyMilitary: CommandHandler<CommandOf<'LevyMilitary'>, Ruleset> = {
  validate(state, { civ, cityState }, ctx) {
    const record = state.cityStates.states[cityState];
    const reason =
      !record || suzerainOf(state, cityState) !== civ
        ? 'ERR_CS_LEVY_NOT_SUZERAIN'
        : record.levy || state.meta.turn < record.levyReadyTurn
          ? 'ERR_CS_LEVY_UNAVAILABLE'
          : !military(state, ctx.rules, cityState).length
            ? 'ERR_CS_LEVY_NO_UNITS'
            : state.civs[civ]!.gold < levyPrice(state, ctx, cityState).total
              ? 'ERR_CS_LEVY_GOLD'
              : null;
    return reason ? { ok: false, reason, params: {} } : { ok: true };
  },
  apply(state, { civ, cityState }, ctx) {
    const record = state.cityStates.states[cityState]!;
    const { total: gold } = levyPrice(state, ctx, cityState);
    const army = military(state, ctx.rules, cityState);
    const units = army.map(({ id }) => id);
    const until = state.meta.turn + ctx.rules.constants.CS!.CS_LEVY_TURNS!;
    addGold(state, ctx, civ, -gold, 'levy');
    for (const unit of army) {
      transferUnit(state, ctx, unit, civ, 'levy');
      const tile = state.map.tiles[unit.tile]!;
      if (
        (record.city !== null && unit.tile === state.cities[record.city]?.tile) ||
        !hasStackSlot(state, ctx.rules, civ, unit.type, unit.tile, new Set([unit.id])) ||
        !canEnterTerritory(state, civ, tile.owner)
      )
        relocate(state, ctx, unit, () => 0, false);
    }
    record.levy = { by: civ, until, units };
    ctx.emit(
      { type: 'LevyStarted', cityState, civ, units, gold, until },
      { tiles: [], civs: [civ, cityState], global: false },
    );
  },
  legal(state, civ) {
    return state.civs
      .filter(({ id }) => suzerainOf(state, id) === civ)
      .map(({ id: cityState }) => ({ type: 'LevyMilitary', civ, cityState }));
  },
};

export function settleLevy(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  cityState: CivId,
  trigger: 'step' | 'war' | 'eliminated',
  eliminated?: CivId,
) {
  const record = state.cityStates.states[cityState]!;
  const levy = record.levy;
  if (!levy) return;
  const { by: civ, units, until } = levy;
  const cause =
    trigger === 'eliminated' && civ === eliminated
      ? 'eliminated'
      : trigger === 'war' && atWar(state, civ, cityState)
        ? 'war'
        : trigger === 'step' && state.meta.turn >= until
          ? 'expired'
          : null;
  if (!cause) return;
  if (cause !== 'eliminated') {
    const city = record.city === null ? undefined : state.cities[record.city];
    for (const id of units) {
      const unit = state.units[id];
      if (!unit || unit.owner !== civ) continue;
      if (!state.civs[cityState]?.alive) {
        removeUnit(state, ctx, unit, 'expired', null);
        continue;
      }
      unit.moves = 0;
      unit.embarked = false;
      transferUnit(state, ctx, unit, cityState, 'levy');
      if (
        state.map.tiles[unit.tile]?.owner !== cityState ||
        isWater(state, unit.tile) ||
        !hasStackSlot(state, ctx.rules, cityState, unit.type, unit.tile, new Set([unit.id]))
      )
        relocate(
          state,
          ctx,
          unit,
          (tile) => {
            if (state.map.tiles[tile]?.owner === cityState) return 0;
            if (!city) return Infinity;
            const { width } = state.map;
            const from = toAxial(tileOffset(city.tile, width));
            return hexDistance(from, toAxial(tileOffset(tile, width))) <=
              ctx.rules.constants.CS!.CS_LEASH!
              ? 1
              : Infinity;
          },
          true,
        );
    }
  }
  record.levy = null;
  record.levyReadyTurn = state.meta.turn + ctx.rules.constants.CS!.CS_LEVY_COOLDOWN!;
  ctx.emit(
    { type: 'LevyEnded', cityState, civ, units, cause },
    { tiles: [], civs: [civ, cityState], global: false },
  );
}

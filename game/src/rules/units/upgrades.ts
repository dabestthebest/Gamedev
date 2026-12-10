import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { CommandHandler, RulesContext, Validation } from '#rules/engine/types.ts';
import { isLand, isWater } from '#rules/map/selectors.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import type { TechId, UnitTypeId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { knowsTech } from '#rules/tech/selectors.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { unitSlot } from './placement.ts';
import { canSupplyUnit, isUnsupplied, requiredResource } from './supply.ts';

export function upgradeTarget(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, unit: Unit) {
  const { rules } = ctx;
  const current = rules.records[unit.type];
  const cityState = state.civs[unit.owner]?.kind === 'cityState';
  const civ = state.civs[unit.owner]?.civType;
  const resource = requiredResource(rules, unit.type);
  const types = (rules.order.unit ?? []) as readonly UnitTypeId[];
  let previous = (current?.replaces ?? unit.type) as UnitTypeId;
  const visited = new Set([previous]);
  let target: UnitTypeId | null = null;
  for (;;) {
    const next = rules.records[previous]?.upgradesTo as UnitTypeId | null | undefined;
    if (!next || visited.has(next)) return target;
    visited.add(next);
    previous = next;
    const candidate =
      types.find((id) => {
        const row = rules.records[id]!;
        return row.replaces === next && row.civ != null && row.civ === civ;
      }) ?? next;
    const row = rules.records[candidate];
    if (!row || (row.tech !== null && !knowsTech(state, unit.owner, row.tech as TechId))) continue;
    if (
      cityState ||
      requiredResource(rules, candidate) === resource ||
      canSupplyUnit(state, ctx, unit.owner, candidate)
    )
      target = candidate;
  }
}

function upgradeCost(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  target: UnitTypeId,
) {
  const { rules } = ctx;
  const c = rules.constants.UNIT;
  const difference =
    (Number(rules.records[target]?.cost) - Number(rules.records[unit.type]?.cost)) / 10;
  const base = (c?.UPGRADE_BASE_GOLD ?? 10) + (c?.UPGRADE_DIFF_MULT ?? 2) * difference;
  const pct = (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ: unit.owner }) ?? []).reduce(
    (sum, { effect }) =>
      sum +
      (effect.kind === 'cost.pct' &&
      !effect.when.length &&
      effect.params.class === 'upgrade' &&
      effect.params.currency === 'gold' &&
      typeof effect.params.pct === 'number'
        ? effect.params.pct
        : 0),
    0,
  );
  return Math.max(
    c?.UPGRADE_MIN_GOLD ?? 15,
    5 * Math.floor((base * ((c?.UPGRADE_GOLD_SCALE ?? 100) + pct)) / 500),
  );
}

export function upgradePreview(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, unit: Unit) {
  const civ = state.civs[unit.owner]!;
  const fail = (reason: string, params = {}): Extract<Validation, { ok: false }> => ({
    ok: false,
    reason,
    params,
  });
  if (
    Object.values(state.cityStates.states).some(
      ({ levy }) =>
        levy?.by === unit.owner && levy.until > state.meta.turn && levy.units.includes(unit.id),
    )
  )
    return fail('ERR_CS_LEVIED_UNIT');
  const slot = unitSlot(ctx.rules, unit.type);
  if (civ.kind !== 'major' || (slot !== 'ship' && slot !== 'military'))
    return fail('ERR_UNITS_NO_UPGRADE');
  const tile = state.map.tiles[unit.tile]!;
  const ownCenter = tile.city !== null && state.cities[tile.city]?.tile === unit.tile;
  if (
    unit.embarked ||
    tile.owner !== unit.owner ||
    !(slot === 'ship' ? isWater(state, unit.tile) || ownCenter : isLand(state, unit.tile))
  )
    return fail('ERR_UNITS_UPGRADE_TILE');
  if (unit.moves <= 0) return fail('ERR_UNITS_NO_MOVES');
  if (isUnsupplied(state, ctx, unit)) return fail('ERR_UNITS_UNSUPPLIED');
  const target = upgradeTarget(state, ctx, unit);
  if (!target) return fail('ERR_UNITS_NO_UPGRADE');
  const cost = upgradeCost(state, ctx, unit, target);
  if (civ.gold < 10 * cost) return fail('ERR_UNITS_NOT_ENOUGH_GOLD', { cost });
  return { ok: true as const, target, gold: 10 * cost };
}

export function applyUpgrade(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  to: UnitTypeId,
  gold: number,
) {
  const { type: from, id, owner, tile } = unit;
  if (gold) addGold(state, ctx, owner, -gold, 'upgrade');
  unit.type = to;
  unit.charges = initialCharges(state, ctx, owner, to, 0);
  unit.maxMoves = maxMovement(state, ctx, unit);
  unit.moves = 0;
  unit.order = null;
  const scope = { tiles: [tile], civs: [owner], global: false };
  ctx.emit({ type: 'UnitUpgraded', unit: id, from, to, gold }, scope);
  ctx.emit({ type: 'UnitCreated', unit: id, owner, tile, unitType: to, cause: 'upgraded' }, scope);
}

export const upgradeUnit: CommandHandler<CommandOf<'UpgradeUnit'>, Ruleset> = {
  validate(state, { unit }, ctx) {
    return upgradePreview(state, ctx, state.units[unit]!);
  },
  apply(state, { unit: id }, ctx) {
    const unit = state.units[id]!;
    const check = upgradePreview(state, ctx, unit);
    if (check.ok) applyUpgrade(state, ctx, unit, check.target, check.gold);
  },
  legal(state, civ, ctx) {
    return Object.values(state.units)
      .filter((unit) => unit.owner === civ && upgradePreview(state, ctx, unit).ok)
      .map((unit) => ({ type: 'UpgradeUnit', civ, unit: unit.id }));
  },
};

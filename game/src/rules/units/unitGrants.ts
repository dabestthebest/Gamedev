import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Effect, EffectTarget } from '#rules/effects/types.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, TechId, UnitTypeId } from '#rules/state/ids.ts';
import { knowsTech } from '#rules/tech/selectors.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { grantPromotionLevel } from './experience.ts';
import { createUnit, spawn } from './placement.ts';
import { canSupplyUnit } from './supply.ts';

function unitLine(ctx: RulesContext<Ruleset>, line: string) {
  const { rules } = ctx;
  const types = ((rules.order.unit ?? []) as UnitTypeId[]).filter(
    (type) => rules.records[type]?.class === line && !rules.records[type]?.replaces,
  );
  const successors = new Set(types.map((type) => rules.records[type]?.upgradesTo));
  let next = types.find((type) => !successors.has(type));
  const ordered = new Set<UnitTypeId>();
  while (next && !ordered.has(next) && types.includes(next)) {
    ordered.add(next);
    next = rules.records[next]?.upgradesTo as UnitTypeId | undefined;
  }
  return [...ordered];
}

function newest(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  line: readonly UnitTypeId[],
) {
  const { rules } = ctx;
  const nation = state.civs[civ]?.civType;
  for (const base of [...line].reverse()) {
    const type =
      ((rules.order.unit ?? []) as UnitTypeId[]).find((id) => {
        const row = rules.records[id];
        return row?.replaces === base && row.civ != null && row.civ === nation;
      }) ?? base;
    const row = rules.records[type];
    if (
      row &&
      (typeof row.tech !== 'string' || knowsTech(state, civ, row.tech as TechId)) &&
      canSupplyUnit(state, ctx, civ, type)
    )
      return type;
  }
}

export function applyUnitGrant(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  target: EffectTarget,
  effect: Effect,
) {
  if (target.kind !== 'city' && target.kind !== 'civ') return;
  const { kind, type, line, promotionLevels } = effect.params;
  if (effect.kind !== 'grant' || kind !== 'unit') return;
  const city = target.kind === 'city' ? state.cities[target.city] : undefined;
  const civ = target.kind === 'civ' ? target.civ : city?.owner;
  if (civ === undefined || !state.civs[civ]?.alive) return;
  const { rules } = ctx;
  const entries = typeof line === 'string' ? unitLine(ctx, line) : [];
  const named = typeof type === 'string' ? (type as UnitTypeId) : undefined;
  const unit = named ?? newest(state, ctx, civ, entries);
  const row = unit ? rules.records[unit] : undefined;
  if (city && unit && row) {
    const tile = spawn(state, rules, city, unit, rules.constants.UNIT?.GRANT_PLACE_RADIUS ?? 6);
    if (tile !== undefined) {
      const created = createUnit(state, ctx, {
        owner: civ,
        type: unit,
        tile,
        cause: 'reward',
        charges: initialCharges(state, ctx, civ, unit, Number(row.charges ?? 0)),
        xpBonusPct: 0,
        movesBonus: 0,
        homeCity: unit === 'unit.trader' ? city.id : null,
      });
      if (created !== null) {
        for (let i = 0; typeof promotionLevels === 'number' && i < promotionLevels; i++)
          grantPromotionLevel(state, ctx, state.units[created]!);
        return;
      }
    }
  }
  const fallback = named ?? entries[0];
  const cost = fallback ? rules.records[fallback]?.cost : undefined;
  if (typeof cost === 'number')
    addGold(
      state,
      ctx,
      civ,
      cost * (rules.constants.GP?.GP_FALLBACK_GOLD_PER_PRODUCTION ?? 4),
      'grant',
    );
}

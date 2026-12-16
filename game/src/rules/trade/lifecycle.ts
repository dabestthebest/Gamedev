import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { civEraIndex } from '#rules/culture/policies.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import type { CityId, CivId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { hostile } from './paths.ts';
import { endRoute, moveTrader } from './routes.ts';

export function immune(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, unit: Unit) {
  return (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ: unit.owner }) ?? []).some(
    ({ effect }) =>
      effect.kind === 'tradeRoute.plunderImmune' &&
      effect.scope === 'civ' &&
      !effect.when.length &&
      effectAppliers['tradeRoute.plunderImmune'](
        effect.params.where,
        state.map.tiles[unit.tile]?.owner === unit.owner,
      ),
  );
}

export function canPlunderTrader(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  by: CivId,
) {
  return (
    unit.type === 'unit.trader' &&
    unit.owner !== by &&
    hostile(state, by, unit.owner) &&
    !immune(state, ctx, unit)
  );
}

function plunder(state: GameState, ctx: RulesContext<Ruleset>, unit: Unit, by: CivId) {
  const { id, owner, tile } = unit;
  ctx.observeWar?.(state, owner, by, { kind: 'traderPlundered' });
  removeUnit(state, ctx, unit, 'plundered', by);
  const route = Object.values(state.trade.routes).find(({ trader }) => trader === id);
  if (route) endRoute(state, ctx, route, 'traderLost', by);
  const major = state.civs[by]?.kind === 'major';
  const gold = major
    ? (ctx.rules.constants.TRADE?.PLUNDER_GOLD_STEP ?? 500) *
      (1 + Math.floor(civEraIndex(state, ctx.rules, by) / 2))
    : 0;
  if (major) {
    addGold(state, ctx, by, gold, 'trader plunder');
    const stats = (state.stats[by] ??= {});
    stats['trade.traders_plundered'] = (stats['trade.traders_plundered'] ?? 0) + 1;
  }
  ctx.emit(
    { type: 'TraderPlundered', unit: id, owner, by, gold },
    { tiles: [tile], civs: [owner, by], global: false },
  );
}

export function plunderOnMove(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  mover: Unit,
  path: readonly TileIndex[],
) {
  if (!['military', 'ship'].includes(unitSlot(ctx.rules, mover.type))) return;
  for (const tile of path)
    for (const unit of Object.values(state.units))
      if (unit.tile === tile && canPlunderTrader(state, ctx, unit, mover.owner))
        plunder(state, ctx, unit, mover.owner);
}

export function cityLost(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: CityId,
  tile: TileIndex,
  former: CivId,
  other: CivId,
  plunderCenter: boolean,
) {
  const traders = Object.values(state.units).filter(
    (unit) => unit.type === 'unit.trader' && unit.owner === former,
  );
  if (plunderCenter && former !== other)
    for (const unit of traders)
      if (unit.tile === tile && !immune(state, ctx, unit)) plunder(state, ctx, unit, other);
  const center = toAxial(tileOffset(tile, state.map.width));
  const home = Object.values(state.cities)
    .filter(({ id, owner }) => id !== city && owner === former)
    .map(({ id, tile }) => ({
      id,
      tile,
      distance: hexDistance(center, toAxial(tileOffset(tile, state.map.width))),
    }))
    .sort((a, b) => a.distance - b.distance || a.id - b.id)[0];
  for (const unit of traders) {
    if (!state.units[unit.id] || unit.homeCity !== city) continue;
    if (!home) removeUnit(state, ctx, unit, 'cityLost', other);
    else {
      unit.homeCity = home.id;
      if (!Object.values(state.trade.routes).some(({ trader }) => trader === unit.id))
        moveTrader(state, ctx, unit, [home.tile]);
    }
  }
  for (const route of Object.values(state.trade.routes))
    if (route.origin === city || route.destination === city)
      endRoute(state, ctx, route, 'cityLost', other);
}

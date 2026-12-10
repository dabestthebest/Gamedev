import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { ItemGate, RulesContext } from '#rules/engine/types.ts';
import { isWater } from '#rules/map/selectors.ts';
import { atWar } from '#rules/movement/zoc.ts';
import type { CivId, ImprovementId, TechId } from '#rules/state/ids.ts';
import { knowsTech, resourceVisible } from '#rules/tech/selectors.ts';
import { placeImprovement } from '#rules/tiles/improvements.ts';
import { repairImprovementAt } from '#rules/tiles/infrastructure.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { applyUpgrade, upgradeTarget } from '#rules/units/upgrades.ts';

export const gateCityStateBuild: ItemGate = (state, ctx, city, item, mode) => {
  const rules = ctx.rules as Ruleset;
  const owner = state.civs[state.cities[city]!.owner];
  if (owner?.kind !== 'cityState') return null;
  const kind = rules.cityStates?.[owner.cityStateType ?? '']?.type;
  const district = rules.cityStateKinds?.[String(kind)]?.district;
  const row = 'id' in item ? rules.records[item.id] : undefined;
  if (
    mode !== 'purchase' &&
    ((item.kind === 'unit' &&
      ['uclass.melee', 'uclass.anti_cavalry', 'uclass.ranged'].includes(String(row?.class))) ||
      (item.kind === 'building' &&
        ((row?.civ == null && row?.belief == null && row?.district === district) ||
          ['bld.ancient_walls', 'bld.medieval_walls', 'bld.renaissance_walls'].includes(
            item.id,
          ))) ||
      (item.kind === 'district' && item.id === district))
  )
    return null;
  return { ok: false as const, reason: 'ERR_CITY_NOT_BUILDABLE', params: {} };
};

export function improveTerritory(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  emit: boolean,
) {
  const { rules } = ctx;
  for (const [at, tile] of state.map.tiles.entries()) {
    if (
      tile.owner !== civ ||
      tile.improvement ||
      !tile.resource ||
      tile.naturalWonder ||
      state.districts.byTile[at] ||
      state.wonders.sites[at]
    )
      continue;
    if (!resourceVisible(state, rules, tile.resource, civ)) continue;
    const row = rules.records[tile.resource];
    const improvement = (
      isWater(state, at) ? row?.waterImprovement : row?.landImprovement
    ) as ImprovementId | null;
    if (!improvement) continue;
    const tech = rules.records[improvement]?.tech;
    if (typeof tech === 'string' && !knowsTech(state, civ, tech as TechId)) continue;
    placeImprovement(state, ctx, at, civ, improvement, emit);
  }
}

export function maintainCityStates(state: GameState, ctx: RulesContext<Ruleset>) {
  const { width } = state.map;
  for (const { kind, id, alive } of state.civs) {
    if (kind !== 'cityState' || !alive) continue;
    for (const unit of Object.values(state.units).sort((a, b) => a.id - b.id)) {
      if (unit.owner !== id || unitSlot(ctx.rules, unit.type) !== 'military') continue;
      const target = upgradeTarget(state, ctx, unit);
      if (target) applyUpgrade(state, ctx, unit, target, 0);
    }
    improveTerritory(state, ctx, id, true);
    const enemies = Object.values(state.units)
      .filter(({ owner }) => atWar(state, id, owner))
      .map(({ tile }) => toAxial(tileOffset(tile, width)));
    for (const [at, tile] of state.map.tiles.entries()) {
      if (tile.owner !== id || !tile.pillaged || !tile.improvement) continue;
      const target = toAxial(tileOffset(at, width));
      if (!enemies.some((source) => hexDistance(source, target) <= 1))
        repairImprovementAt(state, ctx, at);
    }
  }
}

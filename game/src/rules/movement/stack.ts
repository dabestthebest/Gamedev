import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { isPassable, isWater, neighbours } from '#rules/map/selectors.ts';
import type { CivId, UnitTypeId } from '#rules/state/ids.ts';

export function unitSlot(rules: Ruleset, type: UnitTypeId) {
  if (type === 'unit.trader') return 'trader';
  const definition = rules.records[type];
  if (definition?.domain === 'naval') return 'ship';
  const unitClass = definition?.class;
  return typeof unitClass === 'string' && rules.records[unitClass]?.military === true
    ? 'military'
    : 'civilian';
}

export function hasStackSlot(
  state: Readonly<GameState>,
  rules: Ruleset,
  owner: CivId,
  type: UnitTypeId,
  tile: TileIndex,
  ignore: ReadonlySet<number> = new Set(),
) {
  if (!isPassable(state, tile)) return false;
  const slot = unitSlot(rules, type);
  if (slot === 'trader') return true;
  const water = isWater(state, tile);
  if (slot === 'ship' && !water) {
    const city = state.map.tiles[tile]!.city;
    const center = city === null ? undefined : state.cities[city];
    if (
      center?.tile !== tile ||
      center.owner !== owner ||
      !neighbours(state, tile).some((i) => isWater(state, i))
    )
      return false;
  }
  let count = 0;
  for (const unit of Object.values(state.units)) {
    if (unit.tile !== tile || ignore.has(unit.id)) continue;
    const other = unitSlot(rules, unit.type);
    if (other === 'trader') continue;
    if (unit.owner !== owner || other === slot) return false;
    count++;
  }
  return !water || count < 2;
}

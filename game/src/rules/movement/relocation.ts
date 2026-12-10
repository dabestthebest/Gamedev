import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isWater } from '#rules/map/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { barbarianBorderProtected } from './barbarian.ts';
import { canOccupyEncampment } from './move.ts';
import { canEmbark, canEnterOcean, maxMovement } from './naval.ts';
import { canEnterTerritory } from './selectors.ts';
import { hasStackSlot, unitSlot } from './stack.ts';

function canStand(
  state: Readonly<GameState>,
  rules: Ruleset,
  unit: Unit,
  at: TileIndex,
  ignore: ReadonlySet<number>,
) {
  const tile = state.map.tiles[at]!;
  const { owner, id } = unit;
  const slot = unitSlot(rules, unit.type);
  const seat = state.civs[owner];
  const city = tile.city === null ? undefined : state.cities[tile.city];
  if (city?.tile === at && city.owner !== owner) return false;
  const district = state.districts.byTile[at];
  if (
    district?.type === 'dist.encampment' &&
    state.cities[district.city]?.owner !== owner &&
    !canOccupyEncampment(state, rules, unit, at)
  )
    return false;
  if (
    !canEnterTerritory(
      state,
      owner,
      tile.owner,
      rules.records[unit.type]?.class === 'uclass.religious',
    ) ||
    barbarianBorderProtected(state, rules, unit, tile.owner)
  )
    return false;
  if (tile.terrain === 'ter.ocean' && !canEnterOcean(state, unit, slot === 'ship')) return false;
  if (
    isWater(state, at) &&
    slot !== 'ship' &&
    ((!unit.embarked && !canEmbark(state, unit)) || seat?.kind === 'cityState')
  )
    return false;
  const camp = state.world.camps[at];
  if (
    camp &&
    (slot !== 'military' ||
      seat?.kind === 'cityState' ||
      (seat?.kind === 'barbarian' && camp.guard !== null && camp.guard !== id))
  )
    return false;
  if (
    at !== unit.tile &&
    seat?.kind === 'major' &&
    state.world.villageOffers[owner] &&
    state.world.villages.includes(at)
  )
    return false;
  return hasStackSlot(state, rules, owner, unit.type, at, ignore);
}

export function relocateIllegalUnits(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civs: readonly CivId[],
) {
  if (!civs.length) return;
  const position = (tile: TileIndex) => toAxial(tileOffset(tile, state.map.width));
  const affected = new Set(civs);
  const units = Object.values(state.units)
    .filter(({ owner }) => affected.has(owner))
    .sort((a, b) => a.owner - b.owner || a.id - b.id);
  for (const unit of units) {
    if (unitSlot(ctx.rules, unit.type) === 'trader') continue;
    const from = unit.tile;
    const ignore = new Set([unit.id]);
    if (canStand(state, ctx.rules, unit, from, ignore)) continue;
    const origin = position(from);
    let nearest: TileIndex | null = null;
    let distance = Infinity;
    for (const at of state.map.tiles.keys()) {
      const candidate = hexDistance(origin, position(at));
      if (candidate >= distance || !canStand(state, ctx.rules, unit, at, ignore)) continue;
      nearest = at;
      distance = candidate;
    }
    if (nearest === null) continue;
    unit.tile = nearest;
    const embarked = isWater(state, nearest) && unitSlot(ctx.rules, unit.type) !== 'ship';
    if (embarked !== unit.embarked) {
      unit.embarked = embarked;
      unit.maxMoves = maxMovement(state, ctx, unit);
      unit.moves = Math.min(unit.moves, unit.maxMoves);
    }
    ctx.emit(
      {
        type: 'UnitMoved',
        unit: unit.id,
        owner: unit.owner,
        path: [nearest],
        embarked,
        cause: 'expelled',
      },
      { tiles: [from, nearest], civs: [unit.owner], global: false },
    );
  }
}

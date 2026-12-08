import { createBitset, decodeBitset, encodeBitset, hasBit, setBit } from '#core/bitset.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, UnitId, WonderId } from '#rules/state/ids.ts';
import type { Civ, SeenTile } from '#rules/state/types.ts';
import { fogState } from './selectors.ts';
import { computeVisible } from './sight.ts';

const scope = (civ: CivId) => ({ tiles: [], civs: [civ], global: false });
const explored = (state: GameState, civ: Civ) =>
  civ.explored === ''
    ? createBitset(state.map.tiles.length)
    : decodeBitset(civ.explored, state.map.tiles.length);

function snapshot(state: GameState, ctx: RulesContext<Ruleset>, index: TileIndex): SeenTile {
  const tile = state.map.tiles[index]!;
  const { feature, resource, improvement, pillaged, road, owner, city } = tile;
  const owningCity = city === null ? undefined : state.cities[city];
  const center = owningCity?.tile === index ? owningCity : undefined;
  const cityOwner = center ? state.civs[center.owner] : undefined;
  const district = state.districts.byTile[index];
  const known = (cityOwner && state.tech.civs[cityOwner.id]?.known) || [];
  let industrial = false;
  if (cityOwner?.kind === 'major') {
    industrial = known.some((id) => {
      const era = ctx.rules.records[id]?.era;
      return era === 'era.industrial' || era === 'era.modern';
    });
  } else if (cityOwner) {
    industrial = state.eras.world === 'era.industrial' || state.eras.world === 'era.modern';
  }
  const hasBuiltWalls = !!district?.buildings.some(
    ({ id }) =>
      id === 'bld.ancient_walls' || id === 'bld.medieval_walls' || id === 'bld.renaissance_walls',
  );
  const builtWonder = (Object.keys(state.wonders.built) as WonderId[])
    .sort()
    .find((id) => state.wonders.built[id]!.tile === index);
  return {
    turn: state.meta.turn,
    feature,
    resource,
    improvement,
    pillaged,
    road,
    owner,
    city,
    cityNameKey: center?.nameKey ?? null,
    cityCustomName: center?.customName ?? null,
    cityPopulation: center?.population ?? null,
    cityCapital: !!center && center.id === cityOwner?.capital,
    cityWalls: !!center && (hasBuiltWalls || known.includes('tech.steel')),
    cityIndustrial: industrial,
    district: district?.builtAs ?? null,
    districtComplete: district?.complete ?? false,
    wonder: builtWonder ?? state.wonders.sites[index]?.wonder ?? null,
    wonderComplete: builtWonder !== undefined,
    camp: !!state.world.camps[index],
    village: state.world.villages.includes(index),
  };
}

function refresh(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  id: CivId,
  unit: UnitId | null,
  emit: boolean,
) {
  const civ = state.civs[id];
  if (!civ) return;
  const before = ctx.cache.visible.get(id) ?? new Set<TileIndex>();
  const after = computeVisible(state, ctx, id);
  ctx.cache.visible.set(id, after);
  if (civ.kind !== 'major') return;
  const bits = explored(state, civ);
  const revealed: TileIndex[] = [];
  for (const tile of before) if (!after.has(tile)) civ.seen[tile] = snapshot(state, ctx, tile);
  for (const tile of after) {
    if (!hasBit(bits, tile)) {
      setBit(bits, tile);
      revealed.push(tile);
    }
    delete civ.seen[tile];
  }
  civ.explored = encodeBitset(bits);
  if (emit && revealed.length)
    ctx.emit(
      { type: 'TilesRevealed', civ: id, tiles: revealed.sort((a, b) => a - b), unit },
      scope(id),
    );
  if (emit && (before.size !== after.size || [...before].some((tile) => !after.has(tile)))) {
    ctx.emit({ type: 'VisibilityChanged', civ: id }, scope(id));
  }
}

export function refreshCiv(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  unit: UnitId | null,
) {
  refresh(state, ctx, civ, unit, true);
}

export function initialVisibility(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const { id } of state.civs) refresh(state, ctx, id, null, false);
}

export function revealTiles(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  id: CivId,
  tiles: readonly TileIndex[],
) {
  const civ = state.civs[id];
  if (civ?.kind !== 'major') return;
  const bits = explored(state, civ);
  for (const tile of tiles)
    if (!state.map.tiles[tile]) throw new RangeError('Invalid reveal tile: ' + tile);
  const revealed = [...new Set(tiles)].filter((tile) => !hasBit(bits, tile)).sort((a, b) => a - b);
  if (!revealed.length) return;
  const visible = ctx.cache.visible.get(id);
  for (const tile of revealed) {
    setBit(bits, tile);
    if (!visible?.has(tile)) civ.seen[tile] = snapshot(state, ctx, tile);
  }
  civ.explored = encodeBitset(bits);
  ctx.emit({ type: 'TilesRevealed', civ: id, tiles: revealed, unit: null }, scope(id));
}

export function refreshSeenTile(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  tile: TileIndex,
) {
  if (fogState(state, ctx, civ, tile) !== 'fogged') return;
  state.civs[civ]!.seen[tile] = snapshot(state, ctx, tile);
  ctx.emit({ type: 'VisibilityChanged', civ }, scope(civ));
}

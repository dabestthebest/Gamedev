import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { int, pick } from '#core/rng.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isPassableLand, neighbours } from '#rules/map/selectors.ts';
import type { CivId, UnitTypeId } from '#rules/state/ids.ts';
import { bestUnitKnownByHalf } from '#rules/tech/selectors.ts';
import { createUnit } from '#rules/units/placement.ts';
import { isLegalCampSite } from '#rules/visibility/selectors.ts';
import type { Camp } from './slice.ts';

function distanceFrom(state: Readonly<GameState>, tile: TileIndex) {
  const axial = (at: TileIndex) => toAxial(tileOffset(at, state.map.width));
  const origin = axial(tile);
  return (at: TileIndex) => hexDistance(origin, axial(at));
}

export function campCap(state: Readonly<GameState>, rules: Ruleset) {
  const c = rules.constants.WORLD;
  const land = state.map.tiles.filter(({ landmass }) => landmass > 0).length;
  const divisor = c?.CAMP_CAP_LAND_PER_CAMP ?? 100;
  const cap = Math.min(
    c?.CAMP_CAP_MAX ?? 12,
    Math.max(c?.CAMP_CAP_MIN ?? 2, Math.floor((2 * land + divisor) / (2 * divisor))),
  );
  return state.meta.setup.barbarians === 'raging'
    ? Math.floor((cap * (c?.RAGING_CAP_PCT ?? 150)) / 100)
    : cap;
}

function spawn(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  owner: CivId,
  type: UnitTypeId,
  tile: TileIndex,
) {
  return createUnit(state, ctx, {
    owner,
    type,
    tile,
    charges: 0,
    xpBonusPct: 0,
    movesBonus: 0,
    homeCity: null,
    cause: 'spawned',
  });
}

function guard(state: GameState, ctx: RulesContext<Ruleset>, owner: CivId, tile: TileIndex) {
  if (Object.values(state.units).some((unit) => unit.tile === tile)) return null;
  const type = bestUnitKnownByHalf(state, ctx.rules, 'melee');
  const id = type ? spawn(state, ctx, owner, type, tile) : null;
  if (id === null) return null;
  state.units[id]!.order = { kind: 'fortify' };
  return id;
}

function attempt(state: GameState, ctx: RulesContext<Ruleset>, owner: CivId) {
  const { world, meta } = state;
  const c = ctx.rules.constants.WORLD;
  if (meta.turn < world.nextCampTurn) return;
  world.nextCampTurn =
    meta.turn +
    (meta.setup.barbarians === 'raging'
      ? (c?.RAGING_ATTEMPT_INTERVAL ?? 4)
      : (c?.CAMP_ATTEMPT_INTERVAL ?? 8));
  if (Object.keys(world.camps).length >= campCap(state, ctx.rules)) return;
  const legal = state.map.tiles.flatMap((_, tile) =>
    isLegalCampSite(state, ctx, tile) ? [tile] : [],
  );
  if (!legal.length) return;
  const majors = Object.values(state.cities)
    .filter(({ owner }) => state.civs[owner]?.kind === 'major')
    .map(({ tile }) => distanceFrom(state, tile));
  const near = legal.filter((tile) =>
    majors.some((dist) => dist(tile) <= (c?.CAMP_NEAR_CITY_MAX ?? 10)),
  );
  const tile = pick(meta.rng.barbarians, near.length ? near : legal);
  const id = guard(state, ctx, owner, tile);
  if (id === null) return;
  world.camps[tile] = {
    tile,
    created: meta.turn,
    nextSpawnTurn: meta.turn + (c?.BARB_FIRST_SPAWN_DELAY ?? 4),
    spawns: 0,
    guard: id,
  };
  const scope = { tiles: [tile], civs: [], global: false };
  ctx.emit({ type: 'TileChanged', tile, fields: ['camp'] }, scope);
  ctx.emit({ type: 'CampCreated', tile }, scope);
}

function spawnTile(state: Readonly<GameState>, rules: Ruleset, camp: Camp, naval: boolean) {
  const occupied = new Set(Object.values(state.units).map(({ tile }) => tile));
  const difficulty = state.meta.setup.difficulty;
  const configured = rules.records[difficulty]?.barbarianBorderTurn;
  const grace =
    typeof configured === 'number' ? configured : difficulty === 'diff.chieftain' ? 20 : 0;
  return neighbours(state, camp.tile)
    .sort((a, b) => a - b)
    .find((tile) => {
      const t = state.map.tiles[tile]!;
      return (
        (naval ? t.terrain === 'ter.coast' : isPassableLand(state, tile)) &&
        !occupied.has(tile) &&
        !state.world.camps[tile]?.guard &&
        (t.city === null || state.cities[t.city]?.tile !== tile) &&
        state.districts.byTile[tile]?.type !== 'dist.encampment' &&
        (state.meta.turn >= grace || t.owner === null || !state.civs[t.owner]?.isHuman)
      );
    });
}

function spawnDue(state: GameState, ctx: RulesContext<Ruleset>, owner: CivId, camp: Camp) {
  const { world, meta } = state;
  const c = ctx.rules.constants.WORLD;
  const raging = meta.setup.barbarians === 'raging';
  if (camp.nextSpawnTurn > meta.turn) return;
  if (camp.guard === null) {
    camp.guard = guard(state, ctx, owner, camp.tile);
    if (camp.guard === null) return;
  } else {
    const guards = new Set(Object.values(world.camps).map(({ guard }) => guard));
    const distance = distanceFrom(state, camp.tile);
    const local = Object.values(state.units).filter(
      (unit) =>
        unit.owner === owner &&
        !guards.has(unit.id) &&
        distance(unit.tile) <= (c?.BARB_LOCAL_RADIUS ?? 4),
    ).length;
    if (local >= (raging ? (c?.RAGING_LOCAL_CAP ?? 3) : (c?.BARB_LOCAL_CAP ?? 2))) return;
    const naval =
      meta.turn >= (c?.BARB_NAVAL_START_TURN ?? 30) && camp.spawns % 2 === 1
        ? bestUnitKnownByHalf(state, ctx.rules, 'naval')
        : null;
    const coast = naval ? spawnTile(state, ctx.rules, camp, true) : undefined;
    const ranged = (world.spawnCount + 1) % (c?.BARB_RANGED_EVERY ?? 3) === 0;
    const type =
      coast !== undefined
        ? naval
        : ((ranged ? bestUnitKnownByHalf(state, ctx.rules, 'ranged') : null) ??
          bestUnitKnownByHalf(state, ctx.rules, 'melee'));
    const tile = coast ?? spawnTile(state, ctx.rules, camp, false);
    if (!type || tile === undefined) return;
    const unit = spawn(state, ctx, owner, type, tile);
    if (unit === null) return;
    world.homes[unit] = { kind: 'camp', tile: camp.tile };
    camp.spawns++;
    if (coast === undefined) world.spawnCount++;
  }
  const interval =
    (c?.BARB_SPAWN_INTERVAL ?? 10) + int(meta.rng.barbarians, 0, c?.BARB_SPAWN_JITTER ?? 2);
  camp.nextSpawnTurn =
    meta.turn + (raging ? Math.floor((interval * (c?.RAGING_SPAWN_PCT ?? 50)) / 100) : interval);
}

export function stepCamps(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const [tile, through] of Object.entries(state.world.campBlocks))
    if (through < state.meta.turn) delete state.world.campBlocks[Number(tile)];
  if (state.meta.setup.barbarians === 'off') return;
  const barbs = state.civs.find(({ kind, alive }) => kind === 'barbarian' && alive);
  if (!barbs) return;
  attempt(state, ctx, barbs.id);
  for (const camp of Object.values(state.world.camps).sort((a, b) => a.tile - b.tile))
    spawnDue(state, ctx, barbs.id, camp);
}

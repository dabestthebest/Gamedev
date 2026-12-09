import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type {
  CommandHandler,
  EventPayload,
  RulesContext,
  Validation,
} from '#rules/engine/types.ts';
import { hasFreshWater, isCoastal, isPassableLand, neighbours } from '#rules/map/selectors.ts';
import { allocateId } from '#rules/state/allocate.ts';
import type { CivId } from '#rules/state/ids.ts';
import { addRoad } from '#rules/tiles/roads.ts';
import { clearTileForSite } from '#rules/tiles/sites.ts';
import { requestClaimRelocation } from './borders.ts';
import { centerYields, waterHousing } from './economy.ts';

const refuse = (reason: string, params: Record<string, string | number> = {}): Validation => ({
  ok: false,
  reason,
  params,
});

function site(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  tile: TileIndex,
): Validation {
  const t = state.map.tiles[tile];
  if (!t || !isPassableLand(state, tile) || t.naturalWonder !== null || t.feature === 'feat.oasis')
    return refuse('ERR_CITY_FOUND_TERRAIN');
  if (t.owner !== null && t.owner !== civ) return refuse('ERR_CITY_FOUND_FOREIGN');
  if (
    state.districts.byTile[tile] ||
    state.wonders.sites[tile] ||
    Object.values(state.wonders.built).some((wonder) => wonder.tile === tile) ||
    state.world.camps[tile] ||
    state.world.villages.includes(tile)
  )
    return refuse('ERR_CITY_FOUND_OBJECT');
  const axial = (i: TileIndex) => toAxial(tileOffset(i, state.map.width));
  const center = axial(tile);
  const nearest = Object.values(state.cities)
    .map((city) => ({ city: city.id, distance: hexDistance(center, axial(city.tile)) }))
    .sort((a, b) => a.distance - b.distance || a.city - b.city)[0];
  if (nearest && nearest.distance < (ctx.rules.constants.CITY?.CITY_MIN_DISTANCE ?? 4))
    return refuse('ERR_CITY_FOUND_TOO_CLOSE', nearest);
  return { ok: true };
}

function chooseName(state: GameState, rules: Ruleset, owner: CivId) {
  const civ = state.civs[owner]!;
  if (civ.kind === 'cityState') {
    const name = rules.records[civ.cityStateType ?? '']?.name;
    return typeof name === 'string' ? name : 'CITY_NAME_GENERIC';
  }
  const used = new Set(Object.values(state.cities).map((city) => city.nameKey));
  const names = (id: string) => {
    const entries = rules.records[id]?.cityNames;
    return Array.isArray(entries) ? (entries as string[]) : [];
  };
  const own = names(civ.civType ?? '');
  while (civ.cityNameIndex < own.length) {
    const key = own[civ.cityNameIndex++]!;
    if (!used.has(key)) return key;
  }
  return (
    (rules.order.civ ?? []).flatMap(names).find((key) => !used.has(key)) ?? 'CITY_NAME_GENERIC'
  );
}

function foundingClaims(
  state: Readonly<GameState>,
  tile: TileIndex,
  extra: readonly TileIndex[] = [],
) {
  return [
    ...new Set([
      tile,
      ...[...neighbours(state, tile), ...extra].filter((i) => state.map.tiles[i]?.owner === null),
    ]),
  ].sort((a, b) => a - b);
}

export function foundingPreview(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  tile: TileIndex,
) {
  const validation = site(state, ctx, civ, tile);
  if (!validation.ok) return validation;
  return {
    ok: true as const,
    yields: centerYields(state, ctx, { owner: civ, tile }),
    claimed: foundingClaims(state, tile),
    freshWater: hasFreshWater(state, tile),
    coastal: isCoastal(state, tile),
    housing: waterHousing(state, ctx, tile),
  };
}

function placeCity(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  owner: CivId,
  tile: TileIndex,
  extra: readonly TileIndex[],
) {
  const civ = state.civs[owner]!;
  const t = state.map.tiles[tile]!;
  const turn = state.meta.turn;
  const id = allocateId(state.meta);
  const city = {
    id,
    owner,
    founder: owner,
    tile,
    nameKey: null,
    customName: null,
    foundedTurn: turn,
    acquired: { how: 'founded', turn, from: null },
    population: 1,
    food: 0,
    border: { store: 0, claimed: 0 },
    worked: [],
    locked: [],
    specialists: {},
    specialistLocks: [],
    focus: 'balanced',
    queue: [],
    repeat: false,
    progress: {},
    overflow: 0,
    hp: ctx.rules.constants.UNIT?.CITY_MAX_HP ?? 200,
    wallHp: 0,
    lastDamagedTurn: null,
    strikeTurn: null,
    rebelTurn: null,
    captureChoice: null,
  } satisfies GameState['cities'][number];
  state.cities[id] = city;
  const district: GameState['districts']['byTile'][number] = {
    tile,
    city: id,
    type: 'dist.city_center',
    builtAs: 'dist.city_center',
    complete: true,
    progress: 0,
    cost: 0,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  state.districts.byTile[tile] = district;
  for (const pins of Object.values(state.districts.pins)) delete pins[tile];
  const emit = (payload: EventPayload, location = tile) =>
    ctx.emit(payload, { tiles: [location], civs: [owner], global: false });
  const fields = clearTileForSite(state, ctx, tile, true);
  if (fields.length) emit({ type: 'TileChanged', tile, fields });
  addRoad(state, ctx, tile, 'city');
  if (t.city !== null && state.cities[t.city]) {
    const prior = state.cities[t.city]!;
    prior.worked = prior.worked.filter((i) => i !== tile);
    prior.locked = prior.locked.filter((i) => i !== tile);
  }
  const claimed = foundingClaims(state, tile, extra);
  for (const i of claimed) {
    state.map.tiles[i]!.owner = owner;
    state.map.tiles[i]!.city = id;
  }
  requestClaimRelocation(state, ctx, new Set(claimed));
  if (civ.kind === 'cityState') civ.capital = id;
  if (civ.kind === 'major' && civ.originalCapital === null) {
    civ.capital = id;
    civ.originalCapital = id;
    district.buildings.push({ id: 'bld.palace', builtAs: 'bld.palace', pillaged: false, turn });
  }
  state.cities[id]!.nameKey = chooseName(state, ctx.rules, owner);
  if (civ.kind === 'major') {
    emit({ type: 'CityFounded', city: id, civ: owner, tile });
    for (const i of claimed) emit({ type: 'TileClaimed', city: id, tile: i, cause: 'founding' }, i);
  }
  return id;
}

export const createCityStateCity = (
  state: GameState,
  ctx: RulesContext<Ruleset>,
  owner: CivId,
  tile: TileIndex,
  extraTiles: readonly TileIndex[],
) => placeCity(state, ctx, owner, tile, extraTiles);

export const foundCity: CommandHandler<CommandOf<'FoundCity'>, Ruleset> = {
  validate(state, cmd, ctx) {
    const unit = state.units[cmd.unit];
    if (
      !unit ||
      unit.owner !== cmd.civ ||
      unit.type !== 'unit.settler' ||
      state.civs[cmd.civ]?.kind !== 'major'
    )
      return refuse('ERR_CITY_FOUND_UNIT');
    if (unit.moves <= 0) return refuse('ERR_CITY_FOUND_UNIT', { reason: 'noMoves' });
    if (unit.embarked) return refuse('ERR_CITY_FOUND_UNIT', { reason: 'embarked' });
    return site(state, ctx, cmd.civ, unit.tile);
  },
  apply(state, { unit: id, civ }, ctx) {
    const unit = state.units[id]!;
    delete state.units[id];
    ctx.emit(
      {
        type: 'UnitRemoved',
        unit: id,
        owner: civ,
        tile: unit.tile,
        cause: 'consumed',
        unitType: unit.type,
        by: null,
      },
      {
        tiles: [unit.tile],
        civs: [civ],
        global: false,
      },
    );
    placeCity(state, ctx, civ, unit.tile, []);
  },
  legal(state, civ, ctx) {
    return Object.values(state.units)
      .filter((unit) => unit.owner === civ && unit.type === 'unit.settler')
      .map(({ id }): CommandOf<'FoundCity'> => ({ type: 'FoundCity', civ, unit: id }))
      .filter((cmd) => foundCity.validate(state, cmd, ctx).ok);
  },
};

export const renameCity: CommandHandler<CommandOf<'RenameCity'>, Ruleset> = {
  validate(_state, { name }, ctx) {
    const size = name.trim().length;
    return size > 0 && size <= (ctx.rules.constants.ARCH?.CITY_NAME_MAX ?? 24)
      ? { ok: true }
      : refuse('ERR_CITY_NAME_INVALID');
  },
  apply(state, { city: id, name, civ }, ctx) {
    const city = state.cities[id]!;
    city.customName = name.trim();
    city.nameKey = null;
    ctx.emit({ type: 'CityRenamed', city: id }, { tiles: [city.tile], civs: [civ], global: false });
  },
  legal: () => [],
};

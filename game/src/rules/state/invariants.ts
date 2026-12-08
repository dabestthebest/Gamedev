import { decodeBitset } from '#core/bitset.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { sortedKeys } from '#core/sort.ts';
import type { TileIndex } from '#core/types.ts';
import type { EntityId, UnitTypeId } from './ids.ts';
import type { CoreState, Tile, Unit } from './types.ts';

export interface InvariantError {
  system: string;
  code: string;
  message: string;
}

type UnitSlot = 'military' | 'civilian' | 'ship' | 'trader';
export interface CoreInvariantOptions {
  sliceKeys?: readonly string[];
  entityIds?: Iterable<EntityId>;
  unitSlot?: (type: UnitTypeId) => UnitSlot;
  isCoastal?: (tile: TileIndex) => boolean;
}

const coreKeys = ['meta', 'map', 'civs', 'cities', 'units', 'stats', 'log'];
const workRadius = 3;

function jsonIssue(value: unknown, path: string, ancestors: Set<object>): string | null {
  if (
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'string' ||
    Number.isSafeInteger(value)
  )
    return null;
  if (value === null || typeof value !== 'object' || ancestors.has(value)) return path;
  const prototype = Object.getPrototypeOf(value);
  if (Array.isArray(value) ? prototype !== Array.prototype : prototype !== Object.prototype)
    return path;
  const keys = Object.keys(value);
  if (
    Object.getOwnPropertySymbols(value).length ||
    Object.getOwnPropertyNames(value).length !== keys.length + (Array.isArray(value) ? 1 : 0) ||
    (Array.isArray(value) && keys.some((key, index) => key !== String(index))) ||
    (Array.isArray(value) && value.length !== keys.length)
  )
    return path;
  ancestors.add(value);
  for (const key of keys.sort()) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !('value' in descriptor)) return path + '.' + key;
    const failure = jsonIssue(descriptor.value, path + '.' + key, ancestors);
    if (failure !== null) return failure;
  }
  ancestors.delete(value);
  return null;
}

function ascending(values: readonly number[]): boolean {
  return values.every((value, index) => index === 0 || values[index - 1]! < value);
}

function riverOn(tile: Tile, dir: number): boolean {
  return (tile.rivers & (1 << dir)) !== 0;
}

export function checkCoreInvariants(
  state: CoreState<unknown>,
  options: CoreInvariantOptions = {},
): InvariantError[] {
  const errors: InvariantError[] = [];
  const add = (code: string, message: string) => errors.push({ system: 'core', code, message });
  const issue = jsonIssue(state, '$', new Set());
  if (issue !== null) {
    add('STATE_JSON', issue + ' is not plain integer JSON');
    return errors;
  }
  const keys = new Set([...coreKeys, ...(options.sliceKeys ?? [])]);
  for (const key of sortedKeys(state))
    if (!keys.delete(key)) add('STATE_SLICE', 'Unexpected state field ' + key);
  for (const key of keys) add('STATE_SLICE', 'Missing state field ' + key);
  if (coreKeys.some((key) => !Object.hasOwn(state, key))) return errors;

  const { map } = state;
  const tileAt = (index: number) =>
    index >= 0 && index < map.tiles.length ? map.tiles[index] : undefined;
  const civAt = (id: number) => (id >= 0 ? state.civs[id] : undefined);
  const cityAt = (id: number) => (Object.hasOwn(state.cities, id) ? state.cities[id] : undefined);
  if (map.width <= 0 || map.height <= 0 || map.tiles.length !== map.width * map.height)
    add('STATE_MAP', 'Tile count does not match the map dimensions');
  for (const tile of map.starts)
    if (!tileAt(tile)) add('STATE_REFERENCE', 'Invalid start tile ' + tile);
  for (const river of map.rivers) {
    for (const [tile, dir] of river.edges) {
      const entry = tileAt(tile);
      if (!entry || dir < 0 || dir > 5 || !riverOn(entry, dir))
        add('STATE_REFERENCE', 'Invalid river edge ' + tile + ':' + dir);
    }
  }
  for (const [index, tile] of map.tiles.entries()) {
    if (tile.owner !== null && !civAt(tile.owner))
      add('STATE_REFERENCE', 'Invalid tile owner at ' + index);
    if (tile.city !== null && (tile.owner === null || cityAt(tile.city)?.owner !== tile.owner))
      add('STATE_REFERENCE', 'Invalid tile city at ' + index);
  }
  if (!civAt(state.meta.activeCiv)) add('STATE_REFERENCE', 'Invalid active civilisation');
  for (const [id, civ] of state.civs.entries()) {
    if (civ.id !== id) add('STATE_REFERENCE', 'Civilisation at wrong index ' + id);
    if (civ.capital !== null && cityAt(civ.capital)?.owner !== id)
      add('STATE_REFERENCE', 'Capital mismatch for ' + id);
    if (civ.originalCapital !== null && !cityAt(civ.originalCapital))
      add('STATE_REFERENCE', 'Invalid original capital for ' + id);
    if (civ.gold < 0 || civ.faith < 0)
      add('STATE_STOCKPILE', 'Negative civilisation stockpile for ' + id);
    if (civ.kind === 'major') {
      try {
        decodeBitset(civ.explored, map.tiles.length);
      } catch {
        add('STATE_FOG', 'Invalid explored bitset for ' + id);
      }
      for (const key of sortedKeys(civ.seen, 'numeric')) {
        if (!tileAt(Number(key))) add('STATE_FOG', 'Invalid seen tile ' + key + ' for ' + id);
      }
    } else if (civ.explored !== '' || Object.keys(civ.seen).length)
      add('STATE_FOG', 'Non-major has saved visibility ' + id);
  }

  const allocated = new Set<EntityId>();
  const idValid = (id: EntityId) => {
    if (!Number.isSafeInteger(id) || id < 1 || id >= state.meta.nextId || allocated.has(id))
      add('STATE_ID', 'Invalid or duplicate entity ID ' + id);
    allocated.add(id);
  };
  if (state.meta.nextId < 1) add('STATE_ID', 'Next ID must be positive');
  for (const key of sortedKeys(state.cities, 'numeric')) {
    const city = state.cities[Number(key)];
    if (!city) {
      add('STATE_ID', 'Invalid city key ' + key);
      continue;
    }
    idValid(city.id);
    if (
      key !== String(city.id) ||
      !civAt(city.owner)?.alive ||
      !civAt(city.founder) ||
      (city.acquired.from !== null && !civAt(city.acquired.from)) ||
      (city.captureChoice !== null &&
        (!civAt(city.captureChoice.captor) || !civAt(city.captureChoice.from))) ||
      tileAt(city.tile)?.city !== city.id ||
      tileAt(city.tile)?.owner !== city.owner
    )
      add('STATE_REFERENCE', 'Invalid city placement or ownership for ' + key);
    if (city.food < 0 || city.border.store < 0)
      add('STATE_STOCKPILE', 'Negative city stockpile for ' + key);
    if (![city.worked, city.locked, city.specialistLocks].every(ascending))
      add('STATE_ORDER', 'Unsorted city tile record for ' + key);
    if (city.locked.some((tile) => !city.worked.includes(tile)))
      add('STATE_REFERENCE', 'Locked tile is not worked for ' + key);
    for (const tile of city.worked) {
      if (
        tile === city.tile ||
        tileAt(tile)?.city !== city.id ||
        hexDistance(
          toAxial(tileOffset(tile, map.width)),
          toAxial(tileOffset(city.tile, map.width)),
        ) > workRadius
      )
        add('STATE_REFERENCE', 'Invalid worked tile ' + tile + ' for ' + key);
    }
  }

  const stacks = new Map<TileIndex, Unit[]>();
  for (const key of sortedKeys(state.units, 'numeric')) {
    const unit = state.units[Number(key)];
    if (!unit) {
      add('STATE_ID', 'Invalid unit key ' + key);
      continue;
    }
    idValid(unit.id);
    if (
      key !== String(unit.id) ||
      !civAt(unit.owner)?.alive ||
      !tileAt(unit.tile) ||
      (unit.homeCity !== null && !cityAt(unit.homeCity)) ||
      (unit.order?.kind === 'goto' &&
        (!tileAt(unit.order.target) || unit.order.path.some((tile) => !tileAt(tile))))
    )
      add('STATE_REFERENCE', 'Invalid unit placement, owner or order for ' + key);
    const stack = stacks.get(unit.tile) ?? [];
    stack.push(unit);
    stacks.set(unit.tile, stack);
  }
  for (const id of options.entityIds ?? []) idValid(id);
  for (const key of sortedKeys(state.stats, 'numeric')) {
    if (String(Number(key)) !== key || !civAt(Number(key)))
      add('STATE_REFERENCE', 'Invalid stats civilisation ' + key);
    for (const stat of sortedKeys(state.stats[Number(key)] ?? {})) {
      if (!/^[a-z][a-z0-9]*\.[a-z][a-z0-9_]*$/i.test(stat))
        add('STATE_STAT', 'Invalid stat key ' + stat);
    }
  }
  if (options.unitSlot) {
    const classify = options.unitSlot;
    for (const [index, stack] of [...stacks].sort(([a], [b]) => a - b)) {
      const tile = tileAt(index);
      if (!tile) continue;
      const counted = stack
        .map((unit) => ({ unit, slot: classify(unit.type) }))
        .filter(({ slot }) => slot !== 'trader');
      const water = ['ter.coast', 'ter.ocean', 'ter.lake'].includes(tile.terrain);
      const count = (slot: UnitSlot) => counted.filter((item) => item.slot === slot).length;
      const ships = counted.filter(({ slot }) => slot === 'ship');
      const center = tile.city !== null && cityAt(tile.city)?.tile === index;
      const legalShip =
        !!center &&
        !!options.isCoastal?.(index) &&
        ships.every(({ unit }) => unit.owner === tile.owner);
      if (
        new Set(counted.map(({ unit }) => unit.owner)).size > 1 ||
        count('military') > 1 ||
        count('civilian') > 1 ||
        ships.length > 1 ||
        (water
          ? counted.length > 2 ||
            counted.some(({ slot, unit }) => slot !== 'ship' && !unit.embarked)
          : ships.length > 0 && !legalShip)
      )
        add('STATE_STACK', 'Illegal unit stack at ' + index);
    }
  }
  return errors;
}

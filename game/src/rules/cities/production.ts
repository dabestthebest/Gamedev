import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { wallBuilding } from '#rules/combat/cityDefense.ts';
import {
  districtPlacement,
  districtSite,
  militaryOccupies,
  placeDistrictSite,
} from '#rules/districts/sites.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { CommandHandler, RulesContext, Validation } from '#rules/engine/types.ts';
import { isPassableLand } from '#rules/map/selectors.ts';
import type { CityId, DistrictTypeId, TechId, UnitTypeId } from '#rules/state/ids.ts';
import type { City, QueueItem } from '#rules/state/types.ts';
import { createUnit, hasStackSlot } from '#rules/units/placement.ts';
import { amenities } from './amenities.ts';

export interface ProductionScratch {
  production?: Partial<Record<CityId, number>>;
}

type SliceItem = Extract<QueueItem, { kind: 'unit' | 'building' }>;
const obsoleteWall = (state: Readonly<GameState>, city: City, item: QueueItem) =>
  item.kind === 'building' &&
  wallBuilding(item.id) &&
  state.tech.civs[city.owner]?.known.includes('tech.steel');
const key = (item: SliceItem) => `${item.kind}:${item.id}`;
const refuse = (reason: string): Validation => ({ ok: false, reason, params: {} });
const scope = (city: City) => ({ tiles: [city.tile], civs: [city.owner], global: false });
const unrestBlocks = (
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: QueueItem,
) => item.kind === 'unit' && item.id === 'unit.settler' && amenities(state, ctx, city).unrest;

function itemGate(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: CityId,
  item: QueueItem,
  mode: 'queue' | 'purchase',
) {
  const result = ctx.itemGate(state, ctx, city, item, mode);
  if (result === 'blocked') throw new Error('Item gate blocked outside completion');
  return result;
}

function buildingDistrict(state: Readonly<GameState>, city: City, type: unknown) {
  return Object.values(state.districts.byTile).find((d) => d.city === city.id && d.type === type);
}

function buildable(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  item: QueueItem,
): item is SliceItem {
  if (item.kind !== 'unit' && item.kind !== 'building') return false;
  if (obsoleteWall(state, city, item)) return false;
  const row = rules.records[item.id];
  if (typeof row?.cost !== 'number' || row.buildable === false) return false;
  const known = state.tech.civs[city.owner]?.known ?? [];
  if (typeof row.tech === 'string' && !known.includes(row.tech as TechId)) return false;
  if (item.kind === 'unit') {
    return (
      row.domain === 'land' &&
      !row.resource &&
      (item.id !== 'unit.settler' ||
        city.population >= (rules.constants.CITY?.SETTLER_MIN_POP ?? 2))
    );
  }
  const district = buildingDistrict(state, city, row.district);
  return (
    !!district?.complete &&
    !district.buildings.some(({ id }) => id === item.id) &&
    (!row.requires || district.buildings.some(({ id }) => id === row.requires))
  );
}

function spawn(state: Readonly<GameState>, rules: Ruleset, city: City, type: UnitTypeId) {
  const { width } = state.map;
  const center = toAxial(tileOffset(city.tile, width));
  const radius = rules.constants.UNIT?.UNIT_PLACE_RADIUS ?? 3;
  return state.map.tiles
    .flatMap(({ owner }, tile) => {
      if ((owner !== null && owner !== city.owner) || !isPassableLand(state, tile)) return [];
      const distance = hexDistance(center, toAxial(tileOffset(tile, width)));
      return distance <= radius ? [{ tile, distance }] : [];
    })
    .sort((a, b) => a.distance - b.distance || a.tile - b.tile)
    .find(({ tile }) => hasStackSlot(state, rules, city.owner, type, tile))?.tile;
}

function cost(state: Readonly<GameState>, rules: Ruleset, city: City, item: SliceItem) {
  const base = rules.records[item.id]!.cost as number;
  const extra =
    item.id === 'unit.settler'
      ? (rules.constants.CITY?.SETTLER_COST_STEP ?? 250) * state.civs[city.owner]!.settlersTrained
      : 0;
  return Math.max(10, base + extra);
}

function target(state: Readonly<GameState>, rules: Ruleset, city: City, item: SliceItem) {
  if (item.kind === 'unit') return spawn(state, rules, city, item.id);
  const district = buildingDistrict(state, city, rules.records[item.id]?.district);
  return district && !district.pillaged ? district.tile : undefined;
}

function finish(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: SliceItem,
  tile: number,
  cause: 'trained' | 'purchased',
) {
  if (item.kind === 'building') {
    state.districts.byTile[tile]!.buildings.push({
      id: item.id,
      builtAs: item.id,
      pillaged: false,
      turn: state.meta.turn,
    });
    ctx.emit({ type: 'BuildingCompleted', city: city.id, building: item.id, tile }, scope(city));
    return null;
  }
  const unit = createUnit(state, ctx, {
    owner: city.owner,
    type: item.id,
    tile,
    cause,
    charges: ctx.rules.records[item.id]!.charges as number,
    xpBonusPct: 0,
    movesBonus: 0,
    homeCity: null,
  });
  if (item.id === 'unit.settler') {
    const from = city.population--;
    state.civs[city.owner]!.settlersTrained++;
    ctx.emit(
      { type: 'PopulationChanged', city: city.id, from, to: city.population, cause: 'settler' },
      scope(city),
    );
  }
  return unit;
}

function candidates(state: Readonly<GameState>, rules: Ruleset, city: City) {
  const items: SliceItem[] = [
    ...(rules.order.unit ?? []).map((id) => ({ kind: 'unit' as const, id: id as UnitTypeId })),
    ...(rules.order.bld ?? []).map((id) => ({
      kind: 'building' as const,
      id: id as Extract<SliceItem, { kind: 'building' }>['id'],
    })),
  ];
  return items.filter((item) => buildable(state, rules, city, item));
}

export const setQueue: CommandHandler<CommandOf<'SetQueue'>, Ruleset> = {
  validate(state, { city: id, items }, ctx) {
    const city = state.cities[id]!;
    if (city.captureChoice) return refuse('ERR_CITY_CAPTURE_PENDING');
    if (items.length > (ctx.rules.constants.ARCH?.MAX_QUEUE_ITEMS ?? 5))
      return refuse('ERR_CITY_QUEUE_LENGTH');
    const buildings = new Set();
    const districts = { ...state.districts.byTile };
    const districtTiles = new Set<TileIndex>();
    for (const item of items) {
      if (unrestBlocks(state, ctx, city, item)) return refuse('ERR_CITY_NOT_BUILDABLE');
      const refusal = itemGate(state, ctx, id, item, 'queue');
      if (refusal) return refusal;
      if (item.kind === 'district') {
        const placement = districtPlacement(state, ctx, city, item, districts);
        if (!placement.ok) return placement;
        if (districtTiles.has(item.tile)) return refuse('ERR_CITY_QUEUE_DUPLICATE');
        districtTiles.add(item.tile);
        districts[item.tile] ??= districtSite(state, ctx, city, item, districts);
        continue;
      }
      const retainedSettler =
        item.kind === 'unit' &&
        item.id === 'unit.settler' &&
        city.queue.some((old) => old.kind === 'unit' && old.id === item.id);
      if (!buildable(state, ctx.rules, city, item) && !retainedSettler)
        return refuse('ERR_CITY_NOT_BUILDABLE');
      if (item.kind === 'building') {
        if (buildings.has(item.id)) return refuse('ERR_CITY_QUEUE_DUPLICATE');
        buildings.add(item.id);
      }
    }
    return { ok: true };
  },
  apply(state, { city: id, items, repeat }, ctx) {
    const city = state.cities[id]!;
    for (const item of items)
      if (item.kind === 'district') placeDistrictSite(state, ctx, city, item);
    city.queue = items.map((item) => ({ ...item }));
    city.repeat = repeat;
  },
  legal: (state, civ, ctx) =>
    Object.values(state.cities)
      .filter(({ owner }) => owner === civ)
      .flatMap((city) =>
        [
          ...candidates(state, ctx.rules, city),
          ...(ctx.rules.order.dist ?? []).flatMap((id) =>
            state.map.tiles.flatMap(({ city: owner }, tile) =>
              owner === city.id && tile !== city.tile
                ? [{ kind: 'district' as const, id: id as DistrictTypeId, tile }]
                : [],
            ),
          ),
        ].map((item) => ({
          type: 'SetQueue',
          civ,
          city: city.id,
          items: [item],
          repeat: false,
        })),
      ),
};

function goldPrice(state: Readonly<GameState>, rules: Ruleset, city: City, item: SliceItem) {
  const remaining = Math.max(0, cost(state, rules, city, item) - (city.progress[key(item)] ?? 0));
  return (rules.constants.CITY?.GOLD_PER_PRODUCTION ?? 4) * Math.ceil(remaining / 10) * 10;
}

export const purchaseItem: CommandHandler<CommandOf<'PurchaseItem'>, Ruleset> = {
  validate(state, { civ, city: id, item, currency }, ctx) {
    const city = state.cities[id]!;
    if (city.captureChoice) return refuse('ERR_CITY_CAPTURE_PENDING');
    if (unrestBlocks(state, ctx, city, item)) return refuse('ERR_CITY_NOT_BUILDABLE');
    const refusal = itemGate(state, ctx, id, item, 'purchase');
    if (refusal) return refusal;
    if (!buildable(state, ctx.rules, city, item)) return refuse('ERR_CITY_NOT_BUILDABLE');
    if (target(state, ctx.rules, city, item) === undefined)
      return refuse(item.kind === 'unit' ? 'ERR_UNITS_NO_SPACE' : 'ERR_CITY_NOT_BUILDABLE');
    if (
      state.civs[civ]?.kind !== 'major' ||
      currency !== 'gold' ||
      ctx.rules.records[item.id]?.goldPurchase !== true
    )
      return refuse('ERR_CITY_PURCHASE_CURRENCY');
    return state.civs[civ]!.gold < goldPrice(state, ctx.rules, city, item)
      ? refuse('ERR_CITY_PURCHASE_FUNDS')
      : { ok: true };
  },
  apply(state, { civ, city: id, item, currency }, ctx) {
    const city = state.cities[id]!;
    if (item.kind !== 'unit' && item.kind !== 'building') return;
    const price = goldPrice(state, ctx.rules, city, item);
    addGold(state, ctx, civ, -price, 'item');
    const unit = finish(state, ctx, city, item, target(state, ctx.rules, city, item)!, 'purchased');
    delete city.progress[key(item)];
    const position = city.queue.findIndex(
      (entry) => entry.kind === item.kind && entry.id === item.id,
    );
    if (position !== -1) city.queue.splice(position, 1);
    ctx.emit({ type: 'ItemPurchased', city: id, item, currency, cost: price, unit }, scope(city));
  },
  legal: (state, civ, ctx) =>
    Object.values(state.cities)
      .filter(({ owner }) => owner === civ)
      .flatMap((city) =>
        candidates(state, ctx.rules, city).map((item) => ({
          type: 'PurchaseItem',
          civ,
          city: city.id,
          item,
          currency: 'gold',
        })),
      ),
};

export function produceItems(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  scratch: ProductionScratch,
) {
  for (const city of Object.values(state.cities).sort((a, b) => a.owner - b.owner || a.id - b.id)) {
    if (city.captureChoice) continue;
    const production = scratch.production?.[city.id] ?? 0;
    const hadQueue = city.queue.length > 0;
    const blocked = new Set<QueueItem>();
    city.queue = city.queue.filter((item) => {
      if (obsoleteWall(state, city, item)) return false;
      const gate = ctx.itemGate(state, ctx, city.id, item, 'complete');
      if (gate && gate !== 'blocked') {
        if (item.kind === 'building' || item.kind === 'unit') delete city.progress[key(item)];
        return false;
      }
      if (gate === 'blocked') blocked.add(item);
      if (item.kind !== 'building') return true;
      const district = buildingDistrict(state, city, ctx.rules.records[item.id]?.district);
      if (!district?.buildings.some(({ id }) => id === item.id)) return true;
      delete city.progress[key(item)];
      return false;
    });
    const item = city.queue[0];
    if (item?.kind === 'district') {
      const site = state.districts.byTile[item.tile];
      if (!site || site.complete || site.type !== item.id || site.city !== city.id) {
        city.queue.shift();
        if (city.queue.length === 0) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
      } else {
        const progress = site.progress + production + city.overflow;
        site.progress = Math.min(progress, site.cost);
        city.overflow = Math.min(
          Math.max(0, progress - site.cost),
          Math.max(site.cost, production),
        );
        if (
          site.progress === site.cost &&
          !blocked.has(item) &&
          !militaryOccupies(state, ctx.rules, city, site.tile)
        ) {
          site.complete = true;
          city.queue.shift();
          ctx.emit(
            { type: 'DistrictCompleted', city: city.id, district: site.type, tile: site.tile },
            { ...scope(city), tiles: [site.tile] },
          );
          ctx.emit({ type: 'ItemProduced', city: city.id, item, unit: null }, scope(city));
          if (city.queue.length === 0) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
        }
      }
      continue;
    }
    if (!item || (item.kind !== 'unit' && item.kind !== 'building')) {
      city.overflow = Math.min(city.overflow + production, Math.max(city.overflow, production));
      if (hadQueue && !item) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
      continue;
    }
    const price = cost(state, ctx.rules, city, item);
    const tile =
      !blocked.has(item) &&
      !unrestBlocks(state, ctx, city, item) &&
      buildable(state, ctx.rules, city, item)
        ? target(state, ctx.rules, city, item)
        : undefined;
    const stored = city.progress[key(item)] ?? 0;
    if (tile === undefined && stored === price) {
      city.overflow = Math.min(
        city.overflow + production,
        Math.max(city.overflow, price, production),
      );
      continue;
    }
    const progress = stored + production + city.overflow;
    city.overflow = 0;
    city.progress[key(item)] = Math.min(progress, price);
    if (progress < price) continue;
    city.overflow = Math.min(progress - price, Math.max(price, production));
    if (tile === undefined) continue;
    const unit = finish(state, ctx, city, item, tile, 'trained');
    delete city.progress[key(item)];
    city.queue.shift();
    if (
      city.repeat &&
      item.kind === 'unit' &&
      !unrestBlocks(state, ctx, city, item) &&
      buildable(state, ctx.rules, city, item) &&
      !itemGate(state, ctx, city.id, item, 'queue')
    )
      city.queue.push(item);
    ctx.emit({ type: 'ItemProduced', city: city.id, item, unit }, scope(city));
    if (city.queue.length === 0) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
  }
}

import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { wallBuilding } from '#rules/combat/cityDefense.ts';
import {
  buildingTarget,
  canQueueBuilding,
  completeBuilding,
  hasBuilding,
  trainingExperience,
} from '#rules/districts/buildings.ts';
import {
  districtProject,
  projectActive,
  projectCost,
  projectProduction,
  victoryProject,
} from '#rules/districts/projects.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import type { Effect } from '#rules/effects/types.ts';
import { completeRepair, repairCost, repairItems, repairStatus } from '#rules/districts/repair.ts';
import type { RepairItem } from '#rules/districts/repair.ts';
import {
  completeDistrict,
  districtPlacement,
  districtSite,
  militaryOccupies,
  placeDistrictSite,
  setSiteProgress,
} from '#rules/districts/sites.ts';
import { addFaith, addGold } from '#rules/engine/treasury.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { CommandHandler, RulesContext, Validation } from '#rules/engine/types.ts';
import { ownCoastalCenter } from '#rules/movement/naval.ts';
import type {
  CityId,
  CivId,
  DistrictTypeId,
  ProjectId,
  TechId,
  UnitTypeId,
  WonderId,
} from '#rules/state/ids.ts';
import type { City, QueueItem } from '#rules/state/types.ts';
import { knowsTech } from '#rules/tech/selectors.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { createUnit, navalSites, spawn } from '#rules/units/placement.ts';
import { canSupplyUnit } from '#rules/units/supply.ts';
import { wonderPlacement, wonderPlacements } from '#rules/wonders/selectors.ts';
import { warnWonderRaces } from '#rules/wonders/race.ts';
import { placeWonderSite, setWonderProgress } from '#rules/wonders/sites.ts';
import { amenities } from './amenities.ts';
import { assignCitizens, cityYields } from './economy.ts';
import { religiousPrice, religiousQuote } from './religiousPrice.ts';
import { cityStateBelowUnitCap } from './selectors.ts';
import { finishWonder } from './wonderGrants.ts';

export interface ProductionScratch {
  production?: Partial<Record<CityId, number>>;
}

type TrainableItem = Extract<QueueItem, { kind: 'unit' | 'building' }>;
type SliceItem = TrainableItem | RepairItem;
const obsoleteWall = (state: Readonly<GameState>, city: City, item: QueueItem) =>
  item.kind === 'building' && wallBuilding(item.id) && knowsTech(state, city.owner, 'tech.steel');
const key = (item: SliceItem | Extract<QueueItem, { kind: 'project' }>) =>
  item.kind === 'repair'
    ? `repair:${item.tile}:${item.building ?? 'district'}`
    : `${item.kind}:${item.id}`;
const refuse = (reason: string): Validation => ({ ok: false, reason, params: {} });
const scope = (city: City) => ({ tiles: [city.tile], civs: [city.owner], global: false });
const isReligiousPurchase = (rules: Ruleset, item: QueueItem | SliceItem) =>
  item.kind === 'unit' && rules.records[item.id]?.faithPrice === 'religion';

const hasSupply = (
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: QueueItem,
) => item.kind !== 'unit' || canSupplyUnit(state, ctx, city.owner, item.id);

export function addLumpProduction(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  amount: number,
  source: 'chop' | 'harvest' | 'other' = 'other',
) {
  const item = city.queue[0];
  if (!item) {
    ctx.observeProduction?.(state, city.owner, source, amount);
    city.overflow += amount;
  } else if (item.kind === 'district') {
    const site = state.districts.byTile[item.tile];
    if (site && !site.complete && site.city === city.id && site.type === item.id) {
      ctx.observeProduction?.(state, city.owner, source, amount);
      ctx.observeSiteProgress?.(
        city.owner,
        'district',
        source,
        Math.min(amount, Math.max(0, site.cost - site.progress)),
      );
      setSiteProgress(state, item.tile, site.progress + amount);
    }
  } else if (item.kind === 'wonder') {
    const site = state.wonders.sites[item.tile];
    if (site?.city === city.id && site.wonder === item.id) {
      ctx.observeProduction?.(state, city.owner, source, amount);
      const cost = ctx.rules.records[item.id]!.cost as number;
      ctx.observeSiteProgress?.(
        city.owner,
        'wonder',
        source,
        Math.min(amount, Math.max(0, cost - site.progress)),
      );
      setWonderProgress(state, item.tile, site.progress + amount);
    }
  } else {
    ctx.observeProduction?.(state, city.owner, source, amount);
    const entry = key(item);
    if (item.kind === 'project' && !Object.hasOwn(city.progress, entry))
      ctx.emit({ type: 'ProjectStarted', city: city.id, project: item.id }, scope(city));
    city.progress[entry] = (city.progress[entry] ?? 0) + amount;
  }
}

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

export { spawn } from '#rules/units/placement.ts';

function unitCanTrainHere(state: Readonly<GameState>, rules: Ruleset, city: City, id: UnitTypeId) {
  const row = rules.records[id];
  return (
    (row?.domain === 'land' ||
      (row?.domain === 'naval' &&
        (ownCoastalCenter(state, city.owner, city.tile) ||
          navalSites(state, rules, city).length > 0))) &&
    (id !== 'unit.settler' || city.population >= (rules.constants.CITY?.SETTLER_MIN_POP ?? 2))
  );
}

function availableSuccessors(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  id: UnitTypeId,
) {
  const { rules } = ctx;
  const unitClass = rules.records[id]?.class;
  if (typeof unitClass !== 'string' || rules.records[unitClass]?.military !== true) return [];
  const civ = state.civs[city.owner]?.civType;
  const unique = (base: UnitTypeId) =>
    (civ &&
      (rules.order.unit ?? []).find((candidate) => {
        const row = rules.records[candidate]!;
        return row.replaces === base && row.civ === civ;
      })) ||
    base;
  const base = (rules.records[id]?.replaces ?? id) as UnitTypeId;
  const visited = new Set<UnitTypeId>([base]);
  const available: UnitTypeId[] = [];
  let current = base;
  for (;;) {
    const next = rules.records[current]?.upgradesTo as UnitTypeId | null | undefined;
    if (!next || visited.has(next)) return available;
    visited.add(next);
    current = next;
    const type = unique(next) as UnitTypeId;
    const row = rules.records[type];
    if (
      row &&
      (row.tech === null || knowsTech(state, city.owner, row.tech as TechId)) &&
      canSupplyUnit(state, ctx, city.owner, type)
    )
      available.push(type);
  }
}

function buildable(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: QueueItem,
  earlier: readonly QueueItem[] = [],
  allowBlocked = false,
): item is TrainableItem {
  const { rules } = ctx;
  if (item.kind !== 'unit' && item.kind !== 'building') return false;
  if (obsoleteWall(state, city, item)) return false;
  const row = rules.records[item.id];
  if (typeof row?.cost !== 'number' || row.buildable === false) return false;
  if (typeof row.tech === 'string' && !knowsTech(state, city.owner, row.tech as TechId))
    return false;
  if (item.kind === 'unit')
    return (
      unitCanTrainHere(state, rules, city, item.id) &&
      availableSuccessors(state, ctx, city, item.id).length === 0
    );
  return canQueueBuilding(state, rules, city, item.id, earlier, allowBlocked);
}

export function unitProductionCost(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  id: UnitTypeId,
) {
  const base = rules.records[id]?.cost;
  if (typeof base !== 'number') return undefined;
  if (id === 'unit.trader')
    return (
      base +
      rules.constants.TRADE!.TRADER_COST_STEP! *
        Object.values(state.units).filter(({ owner, type }) => owner === civ && type === id).length
    );
  if (id === 'unit.builder')
    return Math.max(
      10,
      base + rules.constants.TILE!.BUILDER_COST_STEP! * (state.civs[civ]?.buildersTrained ?? 0),
    );
  const extra =
    id === 'unit.settler'
      ? (rules.constants.CITY?.SETTLER_COST_STEP ?? 250) * state.civs[civ]!.settlersTrained
      : 0;
  return Math.max(10, base + extra);
}

function cost(state: Readonly<GameState>, rules: Ruleset, city: City, item: SliceItem) {
  if (item.kind === 'repair') return repairCost(state, rules, item);
  if (item.kind === 'unit') return unitProductionCost(state, rules, city.owner, item.id)!;
  return Math.max(10, rules.records[item.id]!.cost as number);
}

function target(state: Readonly<GameState>, rules: Ruleset, city: City, item: SliceItem) {
  if (item.kind === 'repair')
    return repairStatus(state, rules, city, item) === 'ready' ? item.tile : undefined;
  if (item.kind === 'unit') return spawn(state, rules, city, item.id);
  return buildingTarget(state, rules, city, item.id);
}

function trainedMoves(state: Readonly<GameState>, rules: Ruleset, city: City, unit: UnitTypeId) {
  const domain = rules.records[unit]?.domain;
  return activeDistricts(state, rules, city.id).reduce(
    (sum, { type }) =>
      sum +
      ((rules.records[type]?.effects ?? []) as Effect[]).reduce(
        (bonus, effect) =>
          effect.kind === 'moves.trainedHere' &&
          effect.scope === 'thisCity' &&
          typeof effect.params.domain === 'string' &&
          typeof effect.params.amount === 'number' &&
          !effect.when.length
            ? bonus +
              effectAppliers['moves.trainedHere'](
                { domain: effect.params.domain, amount: effect.params.amount },
                domain,
              )
            : bonus,
        0,
      ),
    0,
  );
}

function finish(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: SliceItem,
  tile: number,
  cause: 'trained' | 'purchased',
  copiedMovesBonus?: number,
) {
  if (item.kind === 'repair') {
    completeRepair(state, ctx, city, item);
    return null;
  }
  if (item.kind === 'building') {
    completeBuilding(state, ctx, city, state.districts.byTile[tile]!, item.id);
    return null;
  }
  const unit = createUnit(state, ctx, {
    owner: city.owner,
    type: item.id,
    tile,
    cause,
    charges: initialCharges(
      state,
      ctx,
      city.owner,
      item.id,
      isReligiousPurchase(ctx.rules, item)
        ? ctx.rules.constants.REL!.MISSIONARY_CHARGES!
        : (ctx.rules.records[item.id]!.charges as number),
    ),
    xpBonusPct: trainingExperience(state, ctx.rules, city, item.id),
    movesBonus: copiedMovesBonus ?? trainedMoves(state, ctx.rules, city, item.id),
    homeCity: item.id === 'unit.trader' ? city.id : null,
  });
  if (unit !== null && item.id === 'unit.builder') state.civs[city.owner]!.buildersTrained++;
  if (item.id === 'unit.settler') {
    const from = city.population;
    city.population -= ctx.rules.constants.CITY?.SETTLER_POP_COST ?? 1;
    state.civs[city.owner]!.settlersTrained++;
    ctx.emit(
      { type: 'PopulationChanged', city: city.id, from, to: city.population, cause: 'settler' },
      scope(city),
    );
  }
  return unit;
}

function candidates(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const { rules } = ctx;
  const items: SliceItem[] = [
    ...(rules.order.unit ?? []).map((id) => ({ kind: 'unit' as const, id: id as UnitTypeId })),
    ...(rules.order.bld ?? []).map((id) => ({
      kind: 'building' as const,
      id: id as Extract<SliceItem, { kind: 'building' }>['id'],
    })),
  ];
  return items.filter(
    (item) =>
      buildable(state, ctx, city, item) &&
      hasSupply(state, ctx, city, item) &&
      !itemGate(state, ctx, city.id, item, 'queue'),
  );
}

export const setQueue: CommandHandler<CommandOf<'SetQueue'>, Ruleset> = {
  validate(state, { city: id, items }, ctx) {
    const city = state.cities[id]!;
    if (city.captureChoice) return refuse('ERR_CITY_CAPTURE_PENDING');
    if (items.length > (ctx.rules.constants.ARCH?.MAX_QUEUE_ITEMS ?? 5))
      return refuse('ERR_CITY_QUEUE_LENGTH');
    const buildings = new Set();
    const repairs = new Set<string>();
    const projects = new Set<ProjectId>();
    const projectGroups = new Set<string>();
    const districts = { ...state.districts.byTile };
    const districtTiles = new Set<TileIndex>();
    const wonderTiles = new Set<TileIndex>();
    const wonders = new Set<WonderId>();
    for (const [index, item] of items.entries()) {
      if (unrestBlocks(state, ctx, city, item)) return refuse('ERR_CITY_NOT_BUILDABLE');
      const refusal = itemGate(state, ctx, id, item, 'queue');
      if (refusal) return refusal;
      if (item.kind === 'district') {
        if (wonderTiles.has(item.tile)) return refuse('ERR_CITY_QUEUE_DUPLICATE');
        const placement = districtPlacement(state, ctx, city, item, districts);
        if (!placement.ok) return placement;
        if (districtTiles.has(item.tile)) return refuse('ERR_CITY_QUEUE_DUPLICATE');
        districtTiles.add(item.tile);
        districts[item.tile] ??= districtSite(state, ctx, city, item, districts);
        continue;
      }
      if (item.kind === 'wonder') {
        if (wonderTiles.has(item.tile) || districtTiles.has(item.tile) || wonders.has(item.id))
          return refuse('ERR_CITY_QUEUE_DUPLICATE');
        const placement = wonderPlacement(
          state,
          ctx,
          city,
          item.id,
          item.tile,
          undefined,
          districts,
        );
        if (!placement.ok) return placement;
        wonders.add(item.id);
        wonderTiles.add(item.tile);
        continue;
      }
      if (item.kind === 'project') {
        if (projects.has(item.id)) return refuse('ERR_CITY_QUEUE_DUPLICATE');
        const victory = victoryProject(ctx.rules, item.id);
        if (victory) {
          const group = victory.onePerCityGroup;
          if (typeof group === 'string') {
            if (projectGroups.has(group)) return refuse('ERR_VICTORY_COMPONENT_ONE_PER_CITY');
            projectGroups.add(group);
          }
          projects.add(item.id);
          continue;
        }
        if (
          !districtProject(ctx.rules, item.id) ||
          (!projectActive(state, ctx.rules, city, item.id) &&
            !city.queue.some((entry) => entry.kind === 'project' && entry.id === item.id))
        )
          return refuse('ERR_CITY_NOT_BUILDABLE');
        projects.add(item.id);
        continue;
      }
      if (item.kind === 'repair') {
        const entry = key(item);
        if (repairs.has(entry)) return refuse('ERR_CITY_QUEUE_DUPLICATE');
        const status = repairStatus(state, ctx.rules, city, item, items.slice(0, index));
        if (
          status === 'invalid' ||
          (status === 'blocked' &&
            !city.queue.some((old) => old.kind === 'repair' && key(old) === entry))
        )
          return refuse('ERR_CITY_NOT_BUILDABLE');
        repairs.add(entry);
        continue;
      }
      const retainedSettler =
        item.kind === 'unit' &&
        item.id === 'unit.settler' &&
        city.queue.some((old) => old.kind === 'unit' && old.id === item.id);
      const retainedBuilding =
        item.kind === 'building' &&
        city.queue.some((old) => old.kind === 'building' && old.id === item.id);
      if (
        !buildable(state, ctx, city, item, items.slice(0, index), retainedBuilding) &&
        !retainedSettler
      )
        return refuse('ERR_CITY_NOT_BUILDABLE');
      if (!hasSupply(state, ctx, city, item)) {
        const same = (entry: QueueItem) => entry.kind === 'unit' && entry.id === item.id;
        if (items.slice(0, index).filter(same).length >= city.queue.filter(same).length)
          return refuse('ERR_CITY_NOT_BUILDABLE');
      }
      if (item.kind === 'building') {
        if (buildings.has(item.id)) return refuse('ERR_CITY_QUEUE_DUPLICATE');
        buildings.add(item.id);
      }
    }
    return { ok: true };
  },
  apply(state, { city: id, items, repeat }, ctx) {
    const city = state.cities[id]!;
    for (const item of items) {
      if (item.kind === 'project' && victoryProject(ctx.rules, item.id))
        for (const other of Object.values(state.cities))
          if (other.owner === city.owner && other.id !== id) delete other.progress[key(item)];
      if (item.kind === 'district') placeDistrictSite(state, ctx, city, item);
      if (item.kind !== 'wonder') continue;
      const oldTile = placeWonderSite(state, ctx, city, item.id, item.tile);
      if (oldTile === null) continue;
      for (const other of Object.values(state.cities)) {
        if (other.owner !== city.owner) continue;
        const before = other.queue.length;
        other.queue = other.queue.filter(
          (entry) => entry.kind !== 'wonder' || entry.id !== item.id || entry.tile !== oldTile,
        );
        if (other.id !== city.id && before && !other.queue.length)
          ctx.emit({ type: 'QueueEmpty', city: other.id }, scope(other));
      }
    }
    city.queue = items.map((item) => ({ ...item }));
    city.repeat = repeat;
  },
  legal: (state, civ, ctx) =>
    Object.values(state.cities)
      .filter(({ owner }) => owner === civ)
      .flatMap((city) =>
        [
          ...candidates(state, ctx, city),
          ...repairItems(state, city),
          ...(ctx.rules.order.proj ?? []).map((id) => ({
            kind: 'project' as const,
            id: id as ProjectId,
          })),
          ...(ctx.rules.order.dist ?? []).flatMap((id) =>
            state.map.tiles.flatMap(({ city: owner }, tile) =>
              owner === city.id && tile !== city.tile
                ? [{ kind: 'district' as const, id: id as DistrictTypeId, tile }]
                : [],
            ),
          ),
          ...(state.civs[civ]?.kind === 'major' ? (ctx.rules.order.won ?? []) : []).flatMap((id) =>
            wonderPlacements(state, ctx, city, id as WonderId).flatMap(({ tile, valid }) =>
              valid ? [{ kind: 'wonder' as const, id: id as WonderId, tile }] : [],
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

export function productionRemaining(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  item: TrainableItem | RepairItem,
) {
  return Math.max(0, cost(state, rules, city, item) - (city.progress[key(item)] ?? 0));
}

export function unitItemClass(rules: Ruleset, id: UnitTypeId) {
  const row = rules.records[id];
  const type = row?.replaces ?? id;
  if (type === 'unit.settler' || type === 'unit.builder' || type === 'unit.trader')
    return 'unitCivilian';
  if (type === 'unit.missionary') return 'unitReligious';
  if (row?.class === 'uclass.naval_melee' || row?.class === 'uclass.naval_ranged')
    return 'unitNaval';
  if (
    ['melee', 'anti_cavalry', 'ranged', 'siege', 'light_cavalry', 'heavy_cavalry', 'recon'].some(
      (cls) => row?.class === `uclass.${cls}`,
    )
  )
    return 'unitLand';
  return null;
}

function cityItemEffects(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  item?: QueueItem,
) {
  return (ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []).filter(
    ({ effect }) =>
      effect.when.every(({ kind, params }) =>
        kind === 'owner.controller'
          ? conditionEvaluators['owner.controller'](params.is, state.civs[city.owner])
          : kind === 'item.era' &&
            item?.kind === 'unit' &&
            Array.isArray(params.in) &&
            params.in.includes(String(ctx.rules.records[item.id]?.era)),
      ),
  );
}

export function itemProduction(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: Exclude<QueueItem, { kind: 'project' | 'wonder' }>,
  base: number,
) {
  const cls = item.kind === 'unit' ? unitItemClass(ctx.rules, item.id) : item.kind;
  const pct = cityItemEffects(state, ctx, city, item).reduce(
    (sum, { effect, source }) =>
      effect.kind === 'production.pct' &&
      cls !== null &&
      effect.params.class === cls &&
      effect.params.district === undefined &&
      (source.kind === 'difficulty' ||
        (item.kind === 'unit'
          ? matchesItem(ctx.rules, item, effect.params.item)
          : item.kind === 'district' &&
            (ctx.rules.records[item.id]?.specialty || item.id === 'dist.aqueduct') &&
            effect.params.item === undefined)) &&
      typeof effect.params.pct === 'number'
        ? sum + effect.params.pct
        : sum,
    0,
  );
  return Math.floor((base * Math.max(0, 100 + pct)) / 100);
}

function wonderProduction(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: Extract<QueueItem, { kind: 'wonder' }>,
  base: number,
) {
  const pct = cityItemEffects(state, ctx, city, item).reduce(
    (sum, { effect }) =>
      effect.kind === 'production.pct' &&
      effect.params.class === 'wonder' &&
      matchesFilter(effect.params.item, item.id) &&
      effect.params.district === undefined &&
      typeof effect.params.pct === 'number'
        ? sum + effect.params.pct
        : sum,
    0,
  );
  return Math.floor((base * Math.max(0, 100 + pct)) / 100);
}

function matchesFilter(filter: Effect['params'][string] | undefined, id: string) {
  return filter === undefined || (Array.isArray(filter) && filter.includes(id));
}

export function wonderTurns(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: Extract<QueueItem, { kind: 'wonder' }>,
) {
  const site = state.wonders.sites[item.tile];
  const placed = site?.city === city.id && site.wonder === item.id;
  const progress = placed ? site.progress : 0;
  const remaining = Number(ctx.rules.records[item.id]?.cost) - progress - city.overflow;
  if (remaining <= 0) return 1;
  let forecast = state;
  let producing = city;
  if (!placed) {
    producing = { ...city, queue: [item] };
    const preview = {
      ...state,
      cities: { ...state.cities, [city.id]: producing },
      districts: { ...state.districts, pins: {} },
      map: {
        ...state.map,
        tiles: state.map.tiles.with(item.tile, { ...state.map.tiles[item.tile]! }),
      },
      wonders: { ...state.wonders, sites: { ...state.wonders.sites } },
    };
    placeWonderSite(preview, { ...ctx, emit: () => {} }, producing, item.id, item.tile);
    assignCitizens(preview, ctx, producing);
    forecast = preview;
  }
  const rate = wonderProduction(
    forecast,
    ctx,
    producing,
    item,
    cityYields(forecast, ctx, producing).production.total,
  );
  return rate > 0 ? Math.ceil(remaining / rate) : Infinity;
}

export function productionTurns(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
) {
  const item = city.queue[0];
  if (!item || ctx.itemGate(state, ctx, city.id, item, 'complete')) return null;
  if (item.kind === 'wonder')
    return militaryOccupies(state, ctx.rules, city, item.tile)
      ? null
      : wonderTurns(state, ctx, city, item);
  const base = cityYields(state, ctx, city).production.total;
  const rate =
    item.kind === 'project'
      ? projectProduction(state, ctx, city, item.id, base)
      : itemProduction(state, ctx, city, item, base);
  const site = item.kind === 'district' ? state.districts.byTile[item.tile] : undefined;
  if (item.kind === 'district' && (!site || militaryOccupies(state, ctx.rules, city, item.tile)))
    return null;
  if (
    item.kind !== 'district' &&
    item.kind !== 'project' &&
    (unrestBlocks(state, ctx, city, item) ||
      !hasSupply(state, ctx, city, item) ||
      target(state, ctx.rules, city, item) === undefined)
  )
    return null;
  const price =
    item.kind === 'district'
      ? site!.cost
      : item.kind === 'project'
        ? projectCost(state, ctx.rules, city, item.id)
        : cost(state, ctx.rules, city, item);
  const progress = item.kind === 'district' ? site!.progress : (city.progress[key(item)] ?? 0);
  const remaining = price - progress - city.overflow;
  return remaining <= 0 ? 1 : rate > 0 ? Math.ceil(remaining / rate) : null;
}

function matchesItem(rules: Ruleset, item: SliceItem, ids: Effect['params'][string] | undefined) {
  if (!Array.isArray(ids)) return true;
  if (item.kind === 'repair') return false;
  const base = rules.records[item.id]?.replaces;
  return ids.includes(item.id) || (typeof base === 'string' && ids.includes(base));
}

function itemPrice(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  item: SliceItem,
  currency: 'gold' | 'faith',
  ctx?: RulesContext<Ruleset>,
) {
  if (currency === 'faith' && ctx && isReligiousPurchase(rules, item))
    return religiousPrice(state, ctx, city, 'unitReligious');
  const remaining = productionRemaining(state, rules, city, item);
  const cls = item.kind === 'unit' ? unitItemClass(rules, item.id) : item.kind;
  const pct = (ctx ? cityItemEffects(state, ctx, city, item) : []).reduce((sum, { effect }) => {
    const { class: kind, item: items, district, currency: money, pct } = effect.params;
    return effect.kind === 'cost.pct' &&
      kind === cls &&
      money === currency &&
      typeof pct === 'number' &&
      (district === undefined ||
        (item.kind === 'building' &&
          district === baseDistrictType(rules, String(rules.records[item.id]?.district)))) &&
      matchesItem(rules, item, items)
      ? sum + pct
      : sum;
  }, 0);
  const rate =
    currency === 'gold'
      ? (rules.constants.CITY?.GOLD_PER_PRODUCTION ?? 4)
      : (rules.constants.CITY?.FAITH_PER_PRODUCTION ?? 2);
  return Math.floor((rate * Math.ceil(remaining / 10) * Math.max(0, 100 + pct)) / 100) * 10;
}

export function goldPrice(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  item: SliceItem,
  ctx?: RulesContext<Ruleset>,
) {
  return itemPrice(state, rules, city, item, 'gold', ctx);
}

export function faithPrice(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: SliceItem,
) {
  return itemPrice(state, ctx.rules, city, item, 'faith', ctx);
}

function faithAllowed(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: SliceItem,
) {
  if (item.kind === 'repair') return false;
  const row = ctx.rules.records[item.id];
  const district =
    item.kind === 'building' ? baseDistrictType(ctx.rules, String(row?.district)) : null;
  const base = typeof row?.replaces === 'string' ? row.replaces : item.id;
  const ids = (value: Effect['params'][string] | undefined) =>
    Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  return cityItemEffects(state, ctx, city, item).some(({ effect }) => {
    const { currency, items, districts } = effect.params;
    return (
      effect.kind === 'purchase.allow' &&
      currency === 'faith' &&
      (ids(items).includes(item.id) ||
        effectAppliers['purchase.allow'](base, district, ids(items), ids(districts)))
    );
  });
}

export const purchaseItem: CommandHandler<CommandOf<'PurchaseItem'>, Ruleset> = {
  validate(state, { civ, city: id, item, currency }, ctx) {
    const city = state.cities[id]!;
    const religious = isReligiousPurchase(ctx.rules, item);
    if (city.captureChoice) return refuse('ERR_CITY_CAPTURE_PENDING');
    if (item.kind === 'project' && victoryProject(ctx.rules, item.id))
      return refuse('ERR_CITY_NOT_PURCHASABLE');
    if (item.kind !== 'repair' && item.kind !== 'unit' && item.kind !== 'building')
      return refuse('ERR_CITY_NOT_BUILDABLE');
    if (religious && currency !== 'faith') return refuse('ERR_CITY_PURCHASE_CURRENCY');
    if (unrestBlocks(state, ctx, city, item)) return refuse('ERR_CITY_NOT_BUILDABLE');
    const refusal = itemGate(state, ctx, id, item, 'purchase');
    if (refusal) return refusal;
    if (
      (!religious && item.kind !== 'repair' && !buildable(state, ctx, city, item)) ||
      !hasSupply(state, ctx, city, item)
    )
      return refuse('ERR_CITY_NOT_BUILDABLE');
    if (target(state, ctx.rules, city, item) === undefined)
      return refuse(item.kind === 'unit' ? 'ERR_UNITS_NO_SPACE' : 'ERR_CITY_NOT_BUILDABLE');
    if (
      state.civs[civ]?.kind !== 'major' ||
      (currency === 'gold'
        ? item.kind !== 'repair' && ctx.rules.records[item.id]?.goldPurchase !== true
        : currency !== 'faith')
    )
      return refuse('ERR_CITY_PURCHASE_CURRENCY');
    if (currency === 'faith' && !religious && !faithAllowed(state, ctx, city, item))
      return refuse(
        item.kind === 'building' ? 'ERR_CITY_NOT_PURCHASABLE' : 'ERR_CITY_PURCHASE_CURRENCY',
      );
    return state.civs[civ]![currency] < itemPrice(state, ctx.rules, city, item, currency, ctx)
      ? refuse(currency === 'faith' ? 'ERR_CITY_NOT_ENOUGH_FAITH' : 'ERR_CITY_PURCHASE_FUNDS')
      : { ok: true };
  },
  apply(state, { civ, city: id, item, currency }, ctx) {
    const city = state.cities[id]!;
    if (item.kind !== 'unit' && item.kind !== 'building' && item.kind !== 'repair') return;
    const quote =
      currency === 'faith' && isReligiousPurchase(ctx.rules, item)
        ? religiousQuote(state, ctx, city, 'unitReligious')
        : null;
    const price = quote?.price ?? itemPrice(state, ctx.rules, city, item, currency, ctx);
    (currency === 'gold' ? addGold : addFaith)(state, ctx, civ, -price, 'item');
    const unit = finish(state, ctx, city, item, target(state, ctx.rules, city, item)!, 'purchased');
    delete city.progress[key(item)];
    const position = city.queue.findIndex(
      (entry) => entry.kind !== 'district' && entry.kind !== 'wonder' && key(entry) === key(item),
    );
    if (position !== -1) city.queue.splice(position, 1);
    ctx.emit({ type: 'ItemPurchased', city: id, item, currency, cost: price, unit }, scope(city));
    if (quote) ctx.observeReligiousPurchase?.('unitReligious', quote.atFloor);
  },
  legal: (state, civ, ctx) =>
    Object.values(state.cities)
      .filter(({ owner }) => owner === civ)
      .flatMap((city) =>
        [
          ...candidates(state, ctx, city),
          ...repairItems(state, city),
          ...(ctx.rules.order.unit ?? []).flatMap((id) =>
            ctx.rules.records[id]?.faithPrice === 'religion'
              ? [{ kind: 'unit' as const, id: id as UnitTypeId }]
              : [],
          ),
        ].flatMap((item) =>
          (isReligiousPurchase(ctx.rules, item)
            ? (['faith'] as const)
            : faithAllowed(state, ctx, city, item)
              ? (['gold', 'faith'] as const)
              : (['gold'] as const)
          ).map((currency) => ({
            type: 'PurchaseItem',
            civ,
            city: city.id,
            item,
            currency,
          })),
        ),
      ),
};

export function produceItems(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  scratch: ProductionScratch,
) {
  for (const city of Object.values(state.cities).sort((a, b) => a.owner - b.owner || a.id - b.id)) {
    if (city.captureChoice) continue;
    let production = scratch.production?.[city.id] ?? 0;
    const hadQueue = city.queue.length > 0;
    const blocked = new Set<QueueItem>();
    city.queue = city.queue.flatMap((item): QueueItem[] => {
      if (item.kind !== 'unit') return [item];
      const successors = availableSuccessors(state, ctx, city, item.id);
      if (!successors.length) return [item];
      const successor = { kind: 'unit', id: successors.at(-1)! } as const;
      const moved = city.progress[key(item)] ?? 0;
      delete city.progress[key(item)];
      if (!buildable(state, ctx, city, successor)) return [];
      const progress = key(successor);
      city.progress[progress] = Math.min(
        (city.progress[progress] ?? 0) + moved,
        cost(state, ctx.rules, city, successor) - 1,
      );
      return [successor];
    });
    city.queue = city.queue.filter((item) => {
      if (obsoleteWall(state, city, item)) return false;
      if (item.kind === 'wonder') {
        const site = state.wonders.sites[item.tile];
        if (site?.city !== city.id || site.wonder !== item.id) return false;
      }
      const gate = ctx.itemGate(state, ctx, city.id, item, 'complete');
      if (gate && gate !== 'blocked') {
        if (item.kind !== 'district' && item.kind !== 'wonder') delete city.progress[key(item)];
        return false;
      }
      if (gate === 'blocked') blocked.add(item);
      if (item.kind === 'repair' && repairStatus(state, ctx.rules, city, item) === 'invalid') {
        delete city.progress[key(item)];
        return false;
      }
      if (item.kind !== 'building' || !hasBuilding(state, ctx.rules, city, item.id)) return true;
      delete city.progress[key(item)];
      return false;
    });
    const item = city.queue[0];
    if (item && item.kind !== 'project' && item.kind !== 'wonder')
      production = itemProduction(state, ctx, city, item, production);
    if (item?.kind === 'wonder') {
      const site = state.wonders.sites[item.tile]!;
      const cost = ctx.rules.records[item.id]!.cost as number;
      production = wonderProduction(state, ctx, city, item, production);
      ctx.observeProduction?.(state, city.owner, 'other', production);
      const progress = site.progress + city.overflow + production;
      ctx.observeSiteProgress?.(
        city.owner,
        'wonder',
        'other',
        Math.max(0, Math.min(progress, cost) - site.progress),
      );
      const canComplete =
        !blocked.has(item) && !militaryOccupies(state, ctx.rules, city, item.tile);
      if (canComplete && progress >= cost) {
        setWonderProgress(state, item.tile, progress);
        city.overflow = 0;
        finishWonder(state, ctx, city, item.tile, cost, production);
      } else if (site.progress < cost) {
        setWonderProgress(state, item.tile, Math.min(progress, cost));
        city.overflow = Math.min(
          Math.max(0, progress - cost),
          Math.max(city.overflow, cost, production),
        );
      } else {
        city.overflow = Math.min(
          city.overflow + production,
          Math.max(city.overflow, cost, production),
        );
      }
      continue;
    }
    ctx.observeProduction?.(state, city.owner, 'other', production);
    if (item?.kind === 'district') {
      const site = state.districts.byTile[item.tile];
      if (!site || site.complete || site.type !== item.id || site.city !== city.id) {
        city.queue.shift();
        if (city.queue.length === 0) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
      } else {
        const progress = site.progress + production + city.overflow;
        ctx.observeSiteProgress?.(
          city.owner,
          'district',
          'other',
          Math.max(0, Math.min(progress, site.cost) - site.progress),
        );
        setSiteProgress(state, item.tile, Math.min(progress, site.cost));
        city.overflow = Math.min(
          Math.max(0, progress - site.cost),
          Math.max(site.cost, production),
        );
        if (
          site.progress === site.cost &&
          !blocked.has(item) &&
          !militaryOccupies(state, ctx.rules, city, site.tile)
        ) {
          city.queue.shift();
          completeDistrict(state, ctx, site.tile);
          ctx.emit({ type: 'ItemProduced', city: city.id, item, unit: null }, scope(city));
          if (city.queue.length === 0) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
        }
      }
      continue;
    }
    const victory = item?.kind === 'project' && victoryProject(ctx.rules, item.id);
    const project = item?.kind === 'project' && (victory || districtProject(ctx.rules, item.id));
    if (
      !item ||
      (item.kind !== 'unit' &&
        item.kind !== 'building' &&
        item.kind !== 'repair' &&
        !(item.kind === 'project' && project))
    ) {
      city.overflow = Math.min(city.overflow + production, Math.max(city.overflow, production));
      if (hadQueue && !item) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
      continue;
    }
    const price =
      item.kind === 'project'
        ? projectCost(state, ctx.rules, city, item.id)
        : cost(state, ctx.rules, city, item);
    const tile =
      !blocked.has(item) &&
      (item.kind !== 'unit' ||
        state.civs[city.owner]?.kind !== 'cityState' ||
        cityStateBelowUnitCap(state, ctx.rules, city.owner)) &&
      !unrestBlocks(state, ctx, city, item) &&
      hasSupply(state, ctx, city, item) &&
      (item.kind === 'project'
        ? victory || projectActive(state, ctx.rules, city, item.id)
        : item.kind === 'repair' || buildable(state, ctx, city, item))
        ? item.kind === 'project'
          ? city.tile
          : target(state, ctx.rules, city, item)
        : undefined;
    const stored = city.progress[key(item)] ?? 0;
    if (tile === undefined && stored >= price) {
      const excess = stored - price;
      if (excess > 0) city.progress[key(item)] = price;
      city.overflow = Math.min(
        city.overflow + production + excess,
        Math.max(city.overflow, price, production),
      );
      continue;
    }
    const progress = stored + production + city.overflow;
    city.overflow = 0;
    if (item.kind === 'project' && progress === 0 && !Object.hasOwn(city.progress, key(item)))
      continue;
    if (item.kind === 'project' && progress > 0 && !Object.hasOwn(city.progress, key(item)))
      ctx.emit({ type: 'ProjectStarted', city: city.id, project: item.id }, scope(city));
    city.progress[key(item)] = Math.min(progress, price);
    if (progress < price) continue;
    city.overflow = Math.min(progress - price, Math.max(price, production));
    if (tile === undefined) continue;
    delete city.progress[key(item)];
    if (item.kind === 'project') {
      ctx.emit({ type: 'ItemProduced', city: city.id, item, unit: null }, scope(city));
      ctx.emit(
        { type: 'ProjectCompleted', city: city.id, project: item.id, civ: city.owner },
        scope(city),
      );
      if (victory) {
        city.queue.shift();
        if (city.queue.length === 0) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
        ctx.flushReactions?.();
        if (state.meta.phase === 'ended') return;
        continue;
      }
      if (city.queue.length === 1) {
        city.progress[key(item)] = 0;
        continue;
      }
    }
    const unit = item.kind === 'project' ? null : finish(state, ctx, city, item, tile, 'trained');
    if (
      unit !== null &&
      item.kind === 'unit' &&
      ctx.rules.records[item.id]?.domain === 'naval' &&
      canSupplyUnit(state, ctx, city.owner, item.id) &&
      ctx
        .providedEffects?.(state, ctx, { kind: 'civ', civ: city.owner })
        .some(
          ({ effect, source }) =>
            source.kind === 'wonder' &&
            effect.kind === 'special' &&
            effect.params.handler === 'doubleNavalUnits',
        )
    ) {
      const extra = spawn(state, ctx.rules, city, item.id);
      if (extra !== undefined)
        finish(state, ctx, city, item, extra, 'trained', state.units[unit]!.movesBonus);
    }
    city.queue.shift();
    if (
      city.repeat &&
      ((item.kind === 'unit' &&
        !unrestBlocks(state, ctx, city, item) &&
        hasSupply(state, ctx, city, item) &&
        buildable(state, ctx, city, item)) ||
        (item.kind === 'project' && projectActive(state, ctx.rules, city, item.id))) &&
      !itemGate(state, ctx, city.id, item, 'queue')
    )
      city.queue.push(item);
    if (item.kind !== 'project')
      ctx.emit({ type: 'ItemProduced', city: city.id, item, unit }, scope(city));
    if (city.queue.length === 0) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
  }
  warnWonderRaces(state, ctx, (city, item) =>
    wonderProduction(state, ctx, city, item, scratch.production?.[city.id] ?? 0),
  );
}

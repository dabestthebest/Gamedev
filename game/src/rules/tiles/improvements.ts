import { pctOf, round5T10 } from '#core/fixed.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, CommandType, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext, Validation } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import { isWater, isWorkable } from '#rules/map/selectors.ts';
import type { CivId, ImprovementId, TechId, UnitId } from '#rules/state/ids.ts';
import type { Tile, Unit } from '#rules/state/types.ts';
import type { YieldAmounts } from './events.ts';
import { resourceVisible } from './selectors.ts';
import { removableFeatureAbility, removeImprovement } from './sites.ts';

type Build = CommandOf<'BuildImprovement'>;
type Fields = ('feature' | 'improvement' | 'pillaged')[];

const refuse = (reason: string, params: Record<string, number | string> = {}): Validation => ({
  ok: false,
  reason,
  params,
});

export function improvementTileAvailable(state: Readonly<GameState>, tile: TileIndex) {
  return (
    isWorkable(state, tile) &&
    !state.map.tiles[tile]!.naturalWonder &&
    !state.world.villages.includes(tile)
  );
}

function terrainMatch(
  state: Readonly<GameState>,
  rules: Ruleset,
  at: TileIndex,
  civ: CivId,
  improvement: ImprovementId,
) {
  const tile = state.map.tiles[at]!;
  const row = rules.records[improvement];
  if (!row?.buildable) return { kind: 'invalid' } as const;
  if (tile.resource && resourceVisible(state, rules, tile.resource, civ)) {
    const resource = rules.records[tile.resource];
    const required = isWater(state, at) ? resource?.waterImprovement : resource?.landImprovement;
    const match =
      required ??
      (rules.order.imp ?? []).find(
        (id) =>
          rules.records[id]?.domain === row.domain &&
          (rules.records[id]?.resources as readonly string[] | undefined)?.includes(tile.resource!),
      );
    if (match === improvement) return { kind: 'valid' } as const;
    if (typeof match === 'string') return { kind: 'resource', improvement: match } as const;
    return { kind: 'invalid' } as const;
  }
  const site = row.withoutResource as
    { tiles: Pick<Tile, 'terrain' | 'relief'>[]; features: string[] } | null | undefined;
  if (!site) return { kind: 'invalid' } as const;
  const bareTile = site.tiles.some(
    ({ terrain, relief }) => terrain === tile.terrain && relief === tile.relief,
  );
  const feature = tile.feature;
  if (feature ? site.features.includes(feature) : bareTile) return { kind: 'valid' } as const;
  if (feature && bareTile && Object.hasOwn(removableFeatureAbility, feature))
    return { kind: 'feature', feature } as const;
  return { kind: 'invalid' } as const;
}

export function chopBase(ctx: RulesContext<Ruleset>, era: number) {
  const dist = ctx.rules.constants.DIST;
  const cost = round5T10(
    pctOf(dist?.DIST_BASE_COST ?? 750, 100 + (dist?.DIST_ERA_STEP_PCT ?? 60) * Math.min(era, 5)),
  );
  return round5T10(pctOf(cost, dist?.CHOP_PCT_OF_DISTRICT_COST ?? 28));
}

function chopYield(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const { rules } = ctx;
  const era = (state.tech.civs[civ]?.known ?? []).reduce((highest, tech) => {
    const id = rules.records[tech]?.era;
    const index = typeof id === 'string' ? rules.records[id]?.eraIndex : null;
    return typeof index === 'number' ? Math.max(highest, index) : highest;
  }, 0);
  return chopBase(ctx, era);
}

function allowedDomain(
  state: Readonly<GameState>,
  at: TileIndex,
  row: Ruleset['records'][string] | undefined,
) {
  return row?.domain === (isWater(state, at) ? 'water' : 'land');
}

function applyImprovement(tile: Tile, improvement: ImprovementId, removeFeature: boolean): Fields {
  if (removeFeature) tile.feature = null;
  tile.improvement = improvement;
  tile.pillaged = false;
  return removeFeature ? ['feature', 'improvement', 'pillaged'] : ['improvement', 'pillaged'];
}

function emitBuilt(
  ctx: RulesContext<Ruleset>,
  tile: TileIndex,
  civ: CivId,
  improvement: ImprovementId,
  unit: UnitId | null,
  fields: Fields,
) {
  const scope = { tiles: [tile], civs: [civ], global: false };
  ctx.emit({ type: 'ImprovementBuilt', tile, improvement, civ, unit }, scope);
  ctx.emit({ type: 'TileChanged', tile, fields }, scope);
}

export function placeImprovement(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  tile: TileIndex,
  civ: CivId,
  improvement: ImprovementId,
  emit: boolean,
): Fields {
  if (
    !improvementTileAvailable(state, tile) ||
    !allowedDomain(state, tile, ctx.rules.records[improvement])
  )
    return [];
  const target = state.map.tiles[tile]!;
  if (target.improvement === improvement) return [];
  const match = terrainMatch(state, ctx.rules, tile, civ, improvement);
  if (match.kind !== 'valid' && match.kind !== 'feature') return [];
  const fields = applyImprovement(target, improvement, match.kind === 'feature');
  if (emit) emitBuilt(ctx, tile, civ, improvement, null, fields);
  return fields;
}

export function canBuildImprovement(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Readonly<Unit>,
  improvement: ImprovementId,
): Validation {
  const { rules } = ctx;
  const row = rules.records[improvement];
  const at = unit.tile;
  const tile = state.map.tiles[at];
  const civ = unit.owner;
  if (!row?.buildable || !(row.builtBy as readonly string[]).includes(unit.type))
    return refuse('ERR_TILES_UNIT_CANNOT');
  if (unit.charges <= 0) return refuse('ERR_TILES_NO_CHARGES');
  if (unit.moves <= 0) return refuse('ERR_TILES_NO_MOVES');
  const tech = row.tech as TechId | null;
  if (tech && !(state.tech.civs[civ]?.known.includes(tech) ?? false))
    return refuse('ERR_TILES_TECH_REQUIRED', { tech });
  if (tile?.owner !== civ) return refuse('ERR_TILES_NOT_OWN_TILE');
  if (!improvementTileAvailable(state, at)) return refuse('ERR_TILES_TILE_UNAVAILABLE');
  const water = isWater(state, at);
  if (
    !allowedDomain(state, at, row) ||
    unit.embarked !== water ||
    (water && unit.type !== 'unit.builder')
  )
    return refuse('ERR_TILES_WRONG_DOMAIN');
  if (tile.improvement === improvement)
    return refuse(tile.pillaged ? 'ERR_TILES_REPAIR_INSTEAD' : 'ERR_TILES_ALREADY_BUILT');
  const match = terrainMatch(state, rules, at, civ, improvement);
  if (match.kind === 'resource')
    return refuse('ERR_TILES_RESOURCE_NEEDS', { improvement: match.improvement });
  if (match.kind === 'feature')
    return refuse('ERR_TILES_FEATURE_BLOCKS', {
      feature: match.feature,
      yield: chopYield(state, ctx, civ),
    });
  if (match.kind === 'invalid') return refuse('ERR_TILES_INVALID_TERRAIN');
  return { ok: true };
}

export const buildImprovement: CommandHandler<Build, Ruleset> = {
  validate(state, { unit, improvement }, ctx) {
    return canBuildImprovement(state, ctx, state.units[unit]!, improvement);
  },
  apply(state, { unit: id, improvement, civ }, ctx) {
    const unit = state.units[id]!;
    const tile = unit.tile;
    const fields = applyImprovement(state.map.tiles[tile]!, improvement, false);
    unit.charges--;
    unit.moves = 0;
    if (unit.order?.kind === 'goto') unit.order = null;
    emitBuilt(ctx, tile, civ, improvement, id, fields);
    if (unit.type === 'unit.builder' && unit.charges === 0)
      removeUnit(state, ctx, unit, 'consumed', null);
  },
  legal(state, civ, ctx) {
    return Object.values(state.units)
      .filter(({ owner, moves, charges }) => owner === civ && moves > 0 && charges > 0)
      .flatMap((unit) =>
        (ctx.rules.order.imp ?? []).flatMap((id) => {
          const improvement = id as ImprovementId;
          return canBuildImprovement(state, ctx, unit, improvement).ok
            ? [{ type: 'BuildImprovement', civ, unit: unit.id, improvement }]
            : [];
        }),
      );
  },
};

function removalTech(rules: Ruleset, feature: NonNullable<Tile['feature']>) {
  const ability = rules.records[feature]?.removeAbility;
  if (typeof ability !== 'string') return undefined;
  return rules.order.tech?.find((tech) => {
    const unlocks = rules.records[tech]?.unlocks;
    return Array.isArray(unlocks) && unlocks.includes(ability);
  }) as TechId | undefined;
}

function resourceHarvest(rules: Ruleset, resource: Tile['resource']) {
  const row = resource && rules.records[resource];
  return row && row.class === 'bonus'
    ? (row.harvest as { tech: TechId | null; yield: 'food' | 'production' | 'gold' })
    : null;
}

export function chopAmount(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  at: TileIndex,
): YieldAmounts {
  const gained: YieldAmounts = {
    food: 0,
    production: 0,
    gold: 0,
    science: 0,
    culture: 0,
    faith: 0,
  };
  const tile = state.map.tiles[at];
  if (!tile) return gained;
  const chop = chopYield(state, ctx, civ);
  const harvest = resourceHarvest(ctx.rules, tile.resource);
  if (harvest) {
    gained[harvest.yield] =
      harvest.yield === 'gold'
        ? (ctx.rules.constants.TILE?.HARVEST_GOLD_MULTIPLIER ?? 2) * chop
        : chop;
  } else if (tile.feature) {
    const removal = ctx.rules.records[tile.feature]?.removal;
    if (removal === 'food' || removal === 'production') gained[removal] = chop;
    if (removal === 'half') gained.food = gained.production = chop / 2;
  }
  return gained;
}

type RemovalAction = Extract<CommandType, 'RemoveFeature' | 'HarvestResource'>;

function removal<A extends RemovalAction>(type: A) {
  const feature = type === 'RemoveFeature';
  function validate(
    state: Readonly<GameState>,
    ctx: RulesContext<Ruleset>,
    unit: Readonly<Unit>,
  ): Validation {
    if (unit.type !== 'unit.builder' && (!feature || unit.type !== 'unit.legion'))
      return refuse('ERR_TILES_UNIT_CANNOT');
    if (unit.charges <= 0) return refuse('ERR_TILES_NO_CHARGES');
    if (unit.moves <= 0) return refuse('ERR_TILES_NO_MOVES');
    const tile = state.map.tiles[unit.tile]!;
    const harvest = resourceHarvest(ctx.rules, tile.resource);
    const removable =
      tile.feature && Object.hasOwn(removableFeatureAbility, tile.feature) ? tile.feature : null;
    const tech = feature ? (removable ? removalTech(ctx.rules, removable) : null) : harvest?.tech;
    if (tech && !state.tech.civs[unit.owner]?.known.includes(tech))
      return refuse('ERR_TILES_TECH_REQUIRED', { tech });
    if (tile.owner !== unit.owner) return refuse('ERR_TILES_NOT_OWN_TILE');
    if (!isWorkable(state, unit.tile) || tile.naturalWonder)
      return refuse('ERR_TILES_TILE_UNAVAILABLE');
    const water = isWater(state, unit.tile);
    if (
      unit.embarked !== water ||
      (water &&
        (feature || (harvest && tile.resource !== 'res.fish' && tile.resource !== 'res.crabs')))
    )
      return refuse('ERR_TILES_WRONG_DOMAIN');
    if (!feature) return harvest ? { ok: true } : refuse('ERR_TILES_NOT_HARVESTABLE');
    if (!tile.feature) return refuse('ERR_TILES_NO_FEATURE');
    if (!removable || !tech) return refuse('ERR_TILES_NOT_REMOVABLE', { feature: tile.feature });
    if (tile.resource && resourceVisible(state, ctx.rules, tile.resource, unit.owner))
      return refuse('ERR_TILES_RESOURCE_PRESENT', { resource: tile.resource });
    return { ok: true };
  }
  return {
    validate(state: Readonly<GameState>, { unit }: { unit: UnitId }, ctx: RulesContext<Ruleset>) {
      return validate(state, ctx, state.units[unit]!);
    },
    apply(
      state: GameState,
      { unit: id, civ }: { unit: UnitId; civ: CivId },
      ctx: RulesContext<Ruleset>,
    ) {
      const unit = state.units[id]!;
      const at = unit.tile;
      const tile = state.map.tiles[at]!;
      const scope = { tiles: [at], civs: [civ], global: false };
      const field = feature ? 'feature' : 'resource';
      const gained = chopAmount(state, ctx, civ, at);
      if (feature) {
        const removed = tile.feature!;
        tile.feature = null;
        ctx.emit(
          { type: 'FeatureRemoved', tile: at, feature: removed, city: tile.city, gained },
          scope,
        );
      } else {
        const removed = tile.resource!;
        tile.resource = null;
        ctx.emit(
          { type: 'ResourceHarvested', tile: at, resource: removed, city: tile.city, gained },
          scope,
        );
      }
      const fields: ('feature' | 'resource' | 'improvement' | 'pillaged')[] = [field];
      if (
        tile.improvement &&
        (!improvementTileAvailable(state, at) ||
          !allowedDomain(state, at, ctx.rules.records[tile.improvement]) ||
          terrainMatch(state, ctx.rules, at, civ, tile.improvement).kind !== 'valid')
      )
        fields.push(...removeImprovement(state, at));
      unit.charges--;
      unit.moves = 0;
      if (unit.order?.kind === 'goto') unit.order = null;
      ctx.emit({ type: 'TileChanged', tile: at, fields }, scope);
      if (unit.type === 'unit.builder' && unit.charges === 0)
        removeUnit(state, ctx, unit, 'consumed', null);
    },
    legal(state: Readonly<GameState>, civ: CivId, ctx: RulesContext<Ruleset>) {
      return Object.values(state.units)
        .filter((unit) => unit.owner === civ && validate(state, ctx, unit).ok)
        .map(({ id }) => ({ type, civ, unit: id }));
    },
  };
}

export const removeFeature = removal('RemoveFeature');
export const harvestResource = removal('HarvestResource');

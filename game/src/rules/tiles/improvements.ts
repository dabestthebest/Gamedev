import { pctOf, round5T10 } from '#core/fixed.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext, Validation } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import { isWater, isWorkable } from '#rules/map/selectors.ts';
import type { CivId, ImprovementId, TechId, UnitId } from '#rules/state/ids.ts';
import type { Tile, Unit } from '#rules/state/types.ts';
import { resourceVisible } from './selectors.ts';
import { removableFeatureAbility } from './sites.ts';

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

function chopYield(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  const era = (state.tech.civs[civ]?.known ?? []).reduce((highest, tech) => {
    const id = rules.records[tech]?.era;
    const index = typeof id === 'string' ? rules.records[id]?.eraIndex : null;
    return typeof index === 'number' ? Math.max(highest, index) : highest;
  }, 0);
  const dist = rules.constants.DIST;
  const cost = round5T10(
    pctOf(dist?.DIST_BASE_COST ?? 750, 100 + (dist?.DIST_ERA_STEP_PCT ?? 60) * era),
  );
  return round5T10(pctOf(cost, dist?.CHOP_PCT_OF_DISTRICT_COST ?? 28));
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
      yield: chopYield(state, rules, civ),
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

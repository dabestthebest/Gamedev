import { round5T10 } from '#core/fixed.ts';
import { baseItemType } from '#data/itemFamily.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { conditionEvaluators } from '#rules/effects/_generated/kinds.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { BuildingId, DistrictTypeId, ProjectId, TechId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import type { YieldAmounts } from '#rules/tiles/events.ts';
import { activeDistricts, baseDistrictType, districtActive } from './selectors.ts';
import { districtEra } from './sites.ts';

export function districtProject(rules: Ruleset, id: ProjectId) {
  const row = rules.records[id];
  if (row?.kind !== 'district' || typeof row.baseCost !== 'number') return undefined;
  return {
    id,
    baseCost: row.baseCost,
    requiresDistrict: row.requiresDistrict,
    yieldKind: row.yield as Exclude<keyof YieldAmounts, 'production'>,
    yieldPct: Number(row.yieldPct ?? rules.constants.DIST?.DISTRICT_PROJECT_YIELD_PCT ?? 25),
    gpClass: row.gpClass,
  };
}

interface VictoryProject {
  victory: 'science' | 'culture';
  baseCost: number;
  tech: TechId | null;
  requiresDistrict: DistrictTypeId;
  requiresBuilding: BuildingId | null;
  requiresPolicies: number;
  requiresEraIndex: number | null;
  oncePerCiv: boolean;
  onePerCivQueued: boolean;
  onePerCityGroup: string | null;
}

export function victoryProject(rules: Ruleset, id: ProjectId) {
  const row = rules.records[id];
  return row?.kind === 'victory' && (row.victory === 'science' || row.victory === 'culture')
    ? (row as unknown as VictoryProject)
    : undefined;
}

export function projectProduction(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  id: ProjectId,
  production: number,
) {
  const row = districtProject(ctx.rules, id) ?? victoryProject(ctx.rules, id);
  if (!row) return production;
  let percent = 0;
  for (const {
    effect: { kind, params, when },
  } of ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []) {
    if (
      kind === 'production.pct' &&
      when.every(
        ({ kind, params }) =>
          kind === 'owner.controller' &&
          conditionEvaluators['owner.controller'](params.is, state.civs[city.owner]),
      ) &&
      params.class === 'project' &&
      (params.item == null || (Array.isArray(params.item) && params.item.includes(id))) &&
      (params.district == null ||
        (Array.isArray(params.district) &&
          params.district.includes(row.requiresDistrict as string))) &&
      typeof params.pct === 'number'
    )
      percent += params.pct;
  }
  return production + Math.floor((production * percent) / 100);
}

export function projectCost(state: Readonly<GameState>, rules: Ruleset, city: City, id: ProjectId) {
  const victory = victoryProject(rules, id);
  if (victory) return victory.baseCost;
  const row = districtProject(rules, id)!;
  const era = districtEra(state, rules, city.owner);
  return round5T10(
    Math.floor(
      (row.baseCost * (100 + (rules.constants.DIST?.DIST_ERA_STEP_PCT ?? 60) * era)) / 100,
    ),
  );
}

export function projectActive(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  id: ProjectId,
) {
  const row = districtProject(rules, id);
  return (
    !!row &&
    activeDistricts(state, rules, city.id).some(
      ({ type }) => baseDistrictType(rules, type) === row.requiresDistrict,
    )
  );
}

export function projectSite(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  row: VictoryProject,
  active: boolean,
) {
  return Object.values(state.districts.byTile).some(
    (district) =>
      district.city === city.id &&
      district.complete &&
      baseDistrictType(rules, district.type) === row.requiresDistrict &&
      (!active || districtActive(state, rules, district)) &&
      (!row.requiresBuilding ||
        district.buildings.some(
          ({ id, pillaged }) =>
            baseItemType(rules, id) === row.requiresBuilding && (!active || !pillaged),
        )),
  );
}

import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { hasRiver, isWater, neighbours } from '#rules/map/selectors.ts';
import type { CityId, CivId, DistrictTypeId, WonderId } from '#rules/state/ids.ts';
import { breakdown, breakdownPart, resourceVisible } from '#rules/tiles/selectors.ts';
import type { YieldAmounts } from '#rules/tiles/events.ts';
import { militaryOccupies } from './sites.ts';
import type { District } from './slice.ts';

interface AdjacencyRow {
  match: string;
  value: number;
  ownTile?: boolean;
  requiresWonder?: WonderId | null;
}

interface AssumedSite {
  tile: TileIndex;
  kind: DistrictTypeId | WonderId;
}

export function baseDistrictType(rules: Ruleset, type: string) {
  const replacement = rules.records[type]?.replaces;
  return typeof replacement === 'string' ? replacement : type;
}

export function districtActive(state: Readonly<GameState>, rules: Ruleset, district: District) {
  if (district.type === 'dist.city_center') return true;
  const city = state.cities[district.city];
  return (
    !!city &&
    district.complete &&
    !district.pillaged &&
    !militaryOccupies(state, rules, city, district.tile)
  );
}

export function activeDistricts(state: Readonly<GameState>, rules: Ruleset, city: CityId) {
  return Object.values(state.districts.byTile).filter(
    (district) => district.city === city && districtActive(state, rules, district),
  );
}

export function cityAdjacency(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: CityId,
) {
  const owner = state.cities[city]!.owner;
  return activeDistricts(state, ctx.rules, city).flatMap(({ tile, type }) => {
    const yieldKind = ctx.rules.records[type]?.adjacencyYield as
      keyof YieldAmounts | null | undefined;
    if (!yieldKind) return [];
    const { total } = adjacency(state, ctx, owner, type, tile);
    return total
      ? [
          {
            yieldKind,
            part: {
              ...breakdownPart(type, total, 'add', {
                kind: 'district',
                id: type,
                civ: owner,
                city,
              }),
              params: { tile },
            },
          },
        ]
      : [];
  });
}

export function adjacency(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  type: DistrictTypeId,
  tile: TileIndex,
  assumed: readonly AssumedSite[] = [],
) {
  const { rules } = ctx;
  const parts: ReturnType<typeof breakdownPart>[] = [];
  if (!state.map.tiles[tile]) return breakdown('T10', parts);
  const district = state.districts.byTile[tile];
  const city = state.cities[district?.city ?? state.map.tiles[tile]!.city ?? -1];
  const rows = (rules.records[type]?.adjacency ?? []) as readonly AdjacencyRow[];
  const built = Object.values(state.wonders.built);
  const owner = (cityId: number) => state.cities[cityId]?.owner;
  const allowed = (requiresWonder: AdjacencyRow['requiresWonder']) => {
    if (!requiresWonder) return true;
    const wonder = state.wonders.built[requiresWonder];
    return !!wonder && owner(wonder.city) === civ;
  };
  function add(row: AdjacencyRow, source: TileIndex) {
    parts.push({ ...breakdownPart(row.match, row.value, 'add'), params: { tile: source } });
  }
  for (const row of rows) {
    if (
      row.ownTile &&
      allowed(row.requiresWonder) &&
      (row.match === 'ownFlat' || (row.match === 'ownRiver' && hasRiver(state, tile)))
    )
      add(row, tile);
  }
  for (const source of neighbours(state, tile)) {
    const terrain = state.map.tiles[source]!;
    const district = state.districts.byTile[source];
    const plan = assumed.find((item) => item.tile === source)?.kind;
    const ownDistrict =
      district && owner(district.city) === civ
        ? district.type
        : plan?.startsWith('dist.')
          ? plan
          : undefined;
    const wonder = built.find((record) => record.tile === source);
    const visibleResource =
      !!terrain.resource && resourceVisible(state, rules, terrain.resource, civ);
    const row = rows.find(({ match, ownTile, requiresWonder }) => {
      if (ownTile || !allowed(requiresWonder)) return false;
      const [kind, value] = match.split(':', 2);
      switch (kind) {
        case 'naturalWonder':
          return (
            !!terrain.naturalWonder &&
            (!value || value === 'any' || terrain.naturalWonder === value)
          );
        case 'relief':
          return terrain.relief === value;
        case 'feature':
          return terrain.feature === value;
        case 'district':
          return (
            !!ownDistrict &&
            (!value || ownDistrict === value || baseDistrictType(rules, ownDistrict) === value)
          );
        case 'wonder':
          return (wonder && owner(wonder.city) === civ) || plan?.startsWith('won.');
        case 'waterResource':
          return visibleResource && isWater(state, source);
        case 'strategicResource':
          return (
            visibleResource &&
            rules.records[terrain.resource!]?.class === 'strategic' &&
            !district &&
            !wonder &&
            !plan &&
            !state.wonders.sites[source]
          );
        case 'improvement':
          return terrain.improvement === value;
        default:
          return false;
      }
    });
    if (row) add(row, source);
  }
  const target =
    city?.owner === civ
      ? ({ kind: 'city', city: city.id } as const)
      : ({ kind: 'civ', civ } as const);
  const effects = collectEffects(state, ctx, target, {
    content: () => [],
    providers: [(s, c, t) => c.providedEffects?.(s, c, t) ?? []],
    testCondition: () => false,
  });
  const base = baseDistrictType(rules, type);
  for (const { effect, source } of effects) {
    const { district, amount } = effect.params;
    if (
      effect.kind !== 'adjacency.flat' ||
      typeof district !== 'string' ||
      typeof amount !== 'number'
    )
      continue;
    const value = effectAppliers['adjacency.flat']({ district, amount }, type, base);
    if (value !== null) parts.push(breakdownPart(source.id, value, 'add', source));
  }
  const total = breakdown('T10', parts).total;
  if (total < 0) parts.push(breakdownPart('clamp', -total, 'clamp'));
  return breakdown('T10', parts);
}

import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { baseDistrictType, sitePlacements } from '#rules/districts/selectors.ts';
import { siteTile } from '#rules/districts/sites.ts';
import type { RulesContext, Validation } from '#rules/engine/types.ts';
import { hasRiver, isLand } from '#rules/map/selectors.ts';
import type { WonderId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';

type PlacementTerm =
  | { kind: 'flat' | 'hills' | 'river' | 'coast' | 'adjacentLand' | 'adjacentCityCenter' }
  | { kind: 'terrain'; terrains: readonly string[] }
  | { kind: 'adjacentResource'; resource: string }
  | { kind: 'adjacentDistrict'; district: string; building?: string };

export function wonderPlacement(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  wonder: WonderId,
  tile: TileIndex,
  opts?: { assumeOwned: boolean },
  districts = state.districts.byTile,
): Validation {
  const site = state.wonders.sites[tile];
  if (site?.wonder === wonder && site.city === city.id) return { ok: true };
  const row = ctx.rules.records[wonder];
  if (
    !row ||
    state.civs[city.owner]?.kind !== 'major' ||
    !state.tech.civs[city.owner]?.known.some((tech) => tech === row.tech)
  )
    return { ok: false, reason: 'ERR_DIST_NOT_UNLOCKED', params: {} };
  if (state.wonders.built[wonder])
    return { ok: false, reason: 'ERR_DIST_WONDER_BUILT', params: {} };
  const ground = siteTile(state, ctx, city, tile, districts, opts);
  if (!ground.ok) return ground;
  const { tile: t, adjacent } = ground;
  const refuse = (term: string): Validation => ({
    ok: false,
    reason: 'ERR_DIST_WONDER_PLACEMENT',
    params: { term },
  });
  const terrain =
    wonder === 'won.machu_picchu'
      ? t.relief === 'mountain'
      : wonder === 'won.colossus' || wonder === 'won.venetian_arsenal'
        ? t.terrain === 'ter.coast'
        : isLand(state, tile) && t.relief !== 'mountain';
  if (!terrain) return refuse('terrain');
  const passes = (term: PlacementTerm) => {
    switch (term.kind) {
      case 'flat':
        return isLand(state, tile) && t.relief !== 'hills' && t.relief !== 'mountain';
      case 'hills':
        return t.relief === 'hills';
      case 'river':
        return hasRiver(state, tile);
      case 'coast':
        return t.terrain === 'ter.coast';
      case 'terrain':
        return term.terrains.includes(t.terrain);
      case 'adjacentCityCenter':
        return adjacent.includes(city.tile);
      case 'adjacentLand':
        return adjacent.some((n) => isLand(state, n));
      case 'adjacentResource':
        return adjacent.some((n) => state.map.tiles[n]!.resource === term.resource);
      case 'adjacentDistrict':
        return adjacent.some((n) => {
          const district = state.districts.byTile[n];
          return (
            district?.complete &&
            state.cities[district.city]?.owner === city.owner &&
            baseDistrictType(ctx.rules, district.type) === term.district &&
            (!term.building ||
              district.buildings.some(
                ({ id }) =>
                  id === term.building || ctx.rules.records[id]?.replaces === term.building,
              ))
          );
        });
    }
  };
  const failed = (row.placement as readonly PlacementTerm[] | undefined)?.find(
    (term) => !passes(term),
  );
  return failed ? refuse(failed.kind) : { ok: true };
}

export function wonderPlacements(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  wonder: WonderId,
  opts?: { assumeOwned: boolean },
) {
  return sitePlacements(state, ctx, city, (tile) =>
    wonderPlacement(state, ctx, city, wonder, tile, opts),
  );
}

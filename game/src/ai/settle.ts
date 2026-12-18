import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { reachablePaths } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { isPassableLand, neighbours } from '#rules/map/selectors.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import { resourceVisible } from '#rules/tiles/selectors.ts';
import type { aiView } from './view.ts';
import type { AIDebugInfo } from './debug.ts';

type View = ReturnType<typeof aiView>;

export function settlePlanner(
  state: Parameters<typeof aiView>[0],
  civ: number,
  ctx: Parameters<typeof aiView>[2],
  explored: (tile: number) => boolean,
  allowsSettlement: View['allowsSettlement'],
  debug?: AIDebugInfo['settle']['sites'],
) {
  const { tiles, width } = state.map;
  const axial = tiles.map((_, tile) => toAxial(tileOffset(tile, width)));
  const dist = (a: number, b: number) => hexDistance(axial[a]!, axial[b]!);
  const constants = ctx.rules.constants.AI;
  const hostile = (owner: number) =>
    state.civs[owner]?.kind === 'barbarian' ||
    state.civs[owner]?.kind === 'freeCities' ||
    state.diplomacy.pairs[`${Math.min(civ, owner)}:${Math.max(civ, owner)}`]?.status === 'war';
  const threats = Object.values(state.units).filter(({ owner, tile, type }) => {
    if (owner === civ || !isVisible(ctx, civ, tile) || !hostile(owner)) return false;
    const cls = ctx.rules.records[type]?.class;
    return typeof cls === 'string' && ctx.rules.records[cls]?.military === true;
  });
  const safe = (tile: number) =>
    threats.every((unit) => dist(tile, unit.tile) > (constants?.SETTLE_HOSTILE_RADIUS ?? 2));
  const owner = (tile: number) =>
    isVisible(ctx, civ, tile) ? tiles[tile]!.owner : (state.civs[civ]?.seen[tile]?.owner ?? null);
  const knownCities = Object.values(state.cities).filter(
    (city) => city.owner === civ || isVisible(ctx, civ, city.tile),
  );
  const knownCenters = tiles.flatMap((_, tile) =>
    state.civs[civ]?.seen[tile]?.cityPopulation != null ? [tile] : [],
  );
  const own = knownCities.filter((city) => city.owner === civ);
  const foreignCapitals = knownCities.filter(
    (city) => city.owner !== civ && state.civs[city.owner]?.capital === city.id,
  );
  const search = (id: number, reserved: readonly number[], legal: ReturnType<View['legal']>) => {
    const unit = state.units[id]!;
    const start = unit.tile;
    const radius = constants?.SETTLE_SEARCH_RADIUS ?? 10;
    const steps = new Map(
      legal.flatMap((command) =>
        command.type === 'MoveUnit' && command.unit === id
          ? [[command.path[0]!, command] as const]
          : [],
      ),
    );
    const paths = new Map<number, { length: number; first: number }>([
      [start, { length: 0, first: start }],
    ]);
    for (const tile of paths.keys()) {
      const path = paths.get(tile)!;
      for (const n of neighbours(state, tile).sort((a, b) => a - b)) {
        if (
          paths.has(n) ||
          path.length >= radius ||
          !explored(n) ||
          !safe(n) ||
          !isPassableLand(state, n)
        )
          continue;
        if (tile === start && !steps.has(n)) continue;
        if (owner(n) !== null && owner(n) !== civ) continue;
        paths.set(n, { length: path.length + 1, first: tile === start ? n : path.first });
      }
    }
    const score = (tile: number) => {
      let ring = 0;
      let unknown = 0;
      let total = 0;
      let count = 0;
      let land = 0;
      const nearby = new Set([tile]);
      for (const n of nearby) {
        const distance = dist(tile, n);
        if (distance < 3) for (const next of neighbours(state, n)) nearby.add(next);
        if (distance <= 2 && explored(n) && isPassableLand(state, n)) land++;
        if (!distance) continue;
        const weight = 4 - distance;
        if (!explored(n)) {
          unknown += weight;
          continue;
        }
        const t = tiles[n]!;
        const visible = isVisible(ctx, civ, n);
        const feature = visible ? t.feature : state.civs[civ]?.seen[n]?.feature;
        const resource = visible ? t.resource : state.civs[civ]?.seen[n]?.resource;
        const records = [
          t.terrain,
          t.relief === 'hills' ? 'ter.hills' : null,
          feature,
          resource && resourceVisible(state, ctx.rules, resource, civ) ? resource : null,
        ];
        let value = 0;
        if (t.relief !== 'mountain' && (owner(n) === null || owner(n) === civ)) {
          for (const record of records) {
            const y = record
              ? (ctx.rules.records[record]?.yields as Record<string, number> | undefined)
              : undefined;
            if (y)
              value +=
                (y.food ?? 0) * 3 +
                (y.production ?? 0) * 2 +
                (y.gold ?? 0) +
                (y.science ?? 0) * 2 +
                (y.culture ?? 0) +
                (y.faith ?? 0);
          }
          if (owner(n) === civ) value = Math.trunc((value * 30) / 100);
        }
        ring += value * weight;
        total += value;
        count++;
      }
      const nearest = own
        .map((city) => ({ distance: dist(tile, city.tile), city }))
        .sort((a, b) => a.distance - b.distance || a.city.id - b.city.id)[0];
      const spacing = nearest
        ? ([0, 6, 8, 4, 2][nearest.distance - 4] ?? 0) *
          (state.civs[civ]?.capital === nearest.city.id ? 2 : 1)
        : 0;
      const adjacent = neighbours(state, tile).filter(explored);
      const fresh =
        tiles[tile]!.rivers !== 0 ||
        adjacent.some(
          (n) =>
            tiles[n]!.terrain === 'ter.lake' ||
            (isVisible(ctx, civ, n) ? tiles[n]!.feature : state.civs[civ]?.seen[n]?.feature) ===
              'feat.oasis',
        );
      const coastal = adjacent.some(
        (n) => tiles[n]!.terrain === 'ter.coast' || tiles[n]!.terrain === 'ter.ocean',
      );
      const bonus =
        spacing + (fresh ? 8 : 0) + (coastal ? 4 : 0) + (tiles[tile]!.relief === 'hills' ? 5 : 0);
      const value = ring + (count ? Math.trunc((total * unknown) / count) : 0) + 40 * bonus;
      return { land, value, ring, unknown, spacing, fresh, coastal };
    };
    const eligible = (tile: number) => {
      const entry = tiles[tile]!;
      const snapshot = state.civs[civ]?.seen[tile];
      const visible = isVisible(ctx, civ, tile);
      const feature = visible ? entry.feature : snapshot?.feature;
      const minDistance = ctx.rules.constants.CITY?.CITY_MIN_DISTANCE ?? 4;
      const nearest = own.length
        ? Math.min(...own.map((city) => dist(tile, city.tile)))
        : dist(start, tile);
      return (
        nearest <= radius &&
        allowsSettlement(tile) &&
        isPassableLand(state, tile) &&
        safe(tile) &&
        (owner(tile) === null || owner(tile) === civ) &&
        entry.naturalWonder === null &&
        feature !== 'feat.oasis' &&
        !(visible ? state.world.villages.includes(tile) : snapshot?.village) &&
        !(visible ? state.world.camps[tile] : snapshot?.camp) &&
        !(visible
          ? state.districts.byTile[tile] || state.wonders.sites[tile]
          : snapshot?.district || snapshot?.wonder) &&
        knownCities.every((city) => dist(tile, city.tile) >= minDistance) &&
        knownCenters.every((center) => dist(tile, center) >= minDistance) &&
        (!own.length || foreignCapitals.every((city) => dist(tile, city.tile) >= nearest)) &&
        reserved.every((target) => dist(tile, target) > (constants?.SETTLE_RESERVE_RADIUS ?? 3))
      );
    };
    const options: {
      tile: number;
      length: number;
      move?: Extract<Command, { type: 'MoveUnit' }> | undefined;
    }[] = own.length
      ? [...paths].map(([tile, path]) => ({
          tile,
          length: path.length,
          move: steps.get(path.first),
        }))
      : [
          ...reachablePaths(
            state,
            ctx,
            id,
            (tile) => explored(tile) && safe(tile) && (owner(tile) === null || owner(tile) === civ),
          ),
        ].map(([tile, { path }]) => ({
          tile,
          length: path.length,
          move: { type: 'MoveUnit', civ, unit: id, path },
        }));
    const candidates = options
      .flatMap(({ tile, length, move }) => {
        if (!eligible(tile)) return [];
        const { land, value, ring, unknown, spacing, fresh, coastal } = score(tile);
        if (land < (constants?.SETTLE_MIN_LAND_R2 ?? 8)) return [];
        const travel = Math.max(
          constants?.SETTLE_TRAVEL_FLOOR_PCT ?? 50,
          100 - length * (constants?.SETTLE_TRAVEL_PCT ?? 3),
        );
        const utility = Math.trunc((value * travel) / 100);
        debug?.push({
          tile,
          value: utility,
          terms: {
            land,
            ring,
            unknown,
            spacing,
            fresh: Number(fresh),
            coastal: Number(coastal),
            travel,
          },
        });
        return [{ tile, value: utility, move }];
      })
      .sort((a, b) => b.value - a.value || a.tile - b.tile);
    if (!own.length) {
      const current = score(start).value;
      const best = candidates[0];
      return best &&
        state.meta.turn === 1 &&
        best.value >= current + 40 * (constants?.CAPITAL_MOVE_MARGIN ?? 10)
        ? best
        : { tile: start, value: current, move: undefined };
    }
    return candidates[0];
  };
  return search;
}

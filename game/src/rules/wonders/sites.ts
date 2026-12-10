import { pctOf } from '#core/fixed.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { clearPins } from '#rules/districts/sites.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, WonderId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { addRoad } from '#rules/tiles/roads.ts';
import { clearRazedSite, clearTileForSite } from '#rules/tiles/sites.ts';

export function removeWonderSite(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  tile: TileIndex,
  owner: CivId,
  razed = false,
) {
  delete state.wonders.sites[tile];
  const fields = razed ? clearRazedSite(state, tile) : [];
  ctx.emit(
    { type: 'TileChanged', tile, fields: [...fields, 'wonder'] },
    { tiles: [tile], civs: [owner], global: false },
  );
}

export function placeWonderSite(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  wonder: WonderId,
  tile: TileIndex,
) {
  const previous = Object.entries(state.wonders.sites).find(
    ([, site]) => site.wonder === wonder && state.cities[site.city]?.owner === city.owner,
  );
  const oldTile = previous ? Number(previous[0]) : null;
  if (oldTile === tile) return null;
  if (oldTile !== null) removeWonderSite(state, ctx, oldTile, city.owner);

  const scope = { tiles: [tile], civs: [city.owner], global: false };
  const fields = clearTileForSite(state, ctx, tile, false);
  addRoad(state, ctx, tile, 'city');
  state.wonders.sites[tile] = { city: city.id, wonder, progress: 0, placed: state.meta.turn };
  clearPins(state, tile);
  ctx.emit({ type: 'TileChanged', tile, fields: [...fields, 'wonder'] }, scope);
  ctx.emit({ type: 'WonderPlaced', city: city.id, wonder, tile }, scope);
  return oldTile;
}

export function setWonderProgress(state: GameState, tile: TileIndex, progress: number) {
  state.wonders.sites[tile]!.progress = Math.max(0, progress);
}

export function completeWonder(state: GameState, ctx: RulesContext<Ruleset>, tile: TileIndex) {
  const { city, wonder, progress } = state.wonders.sites[tile]!;
  const civ = state.cities[city]!.owner;
  const row = ctx.rules.records[wonder]!;
  state.wonders.built[wonder] = { civ, city, tile, turn: state.meta.turn };
  delete state.wonders.sites[tile];
  ctx.emit(
    { type: 'WonderCompleted', city, wonder, tile, civ },
    { tiles: [tile], civs: [civ], global: true },
  );
  for (const effect of (row.onComplete ?? []) as readonly Effect[]) {
    ctx.emit(
      {
        type: 'EffectGranted',
        target: effect.scope === 'thisCity' ? { kind: 'city', city } : { kind: 'civ', civ },
        source: { kind: 'wonder', id: wonder, city, civ },
        effect,
      },
      { tiles: [tile], civs: [civ], global: false },
    );
  }
  const ownerOf = (id: City['id']) => state.cities[id]!.owner;
  const losses = Object.entries(state.wonders.sites)
    .filter(([, site]) => site.wonder === wonder)
    .sort(([, a], [, b]) => ownerOf(a.city) - ownerOf(b.city) || a.city - b.city)
    .map(([at, site]) => {
      const lostTile = Number(at);
      const owner = ownerOf(site.city);
      const refund = pctOf(site.progress, ctx.rules.constants.DIST?.WONDER_LOSS_REFUND_PCT ?? 50);
      removeWonderSite(state, ctx, lostTile, owner);
      ctx.emit(
        { type: 'WonderLost', city: site.city, wonder, to: civ, refund },
        { tiles: [lostTile], civs: [owner], global: false },
      );
      return { city: site.city, wonder, refund };
    });
  return { excess: progress - (row.cost as number), losses };
}

import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { amenities } from '#rules/cities/amenities.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isPassableLand } from '#rules/map/selectors.ts';
import { bestUnitKnownByHalf } from '#rules/tech/selectors.ts';
import { createUnit } from '#rules/units/placement.ts';

export function stepRebels(state: GameState, ctx: RulesContext<Ruleset>) {
  const barbs = state.civs.find(({ kind, alive }) => kind === 'barbarian' && alive);
  if (!barbs) return;
  const { turn } = state.meta;
  const axial = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  for (const city of Object.values(state.cities).sort((a, b) => a.id - b.id)) {
    if (state.civs[city.owner]?.kind !== 'major') continue;
    if (!amenities(state, ctx, city).unrest) {
      city.rebelTurn = null;
      continue;
    }
    if (city.rebelTurn === null) {
      city.rebelTurn = turn;
      continue;
    }
    if (turn - city.rebelTurn < (ctx.rules.constants.WORLD?.REBEL_INTERVAL ?? 5)) continue;
    city.rebelTurn = turn;
    const type = bestUnitKnownByHalf(state, ctx.rules, 'melee');
    if (!type) continue;
    const occupied = new Set(Object.values(state.units).map(({ tile }) => tile));
    const origin = axial(city.tile);
    let site: number | null = null;
    let closest = 3;
    for (const [tile, entry] of state.map.tiles.entries()) {
      const distance = hexDistance(origin, axial(tile));
      if (
        distance < 1 ||
        distance >= closest ||
        !isPassableLand(state, tile) ||
        occupied.has(tile) ||
        (entry.city !== null && state.cities[entry.city]?.tile === tile) ||
        state.districts.byTile[tile]?.type === 'dist.encampment'
      )
        continue;
      site = tile;
      closest = distance;
    }
    if (site === null) continue;
    const unit = createUnit(state, ctx, {
      owner: barbs.id,
      type,
      tile: site,
      charges: 0,
      xpBonusPct: 0,
      movesBonus: 0,
      homeCity: null,
      cause: 'rebel',
    });
    if (unit !== null) state.world.homes[unit] = { kind: 'city', city: city.id };
  }
}

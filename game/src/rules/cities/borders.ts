import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { CommandHandler, RulesContext, Validation } from '#rules/engine/types.ts';
import { neighbours } from '#rules/map/selectors.ts';
import type { City } from '#rules/state/types.ts';
import { resourceVisible, tileYield } from '#rules/tiles/selectors.ts';

const count = (ctx: RulesContext<Ruleset>, key: string, fallback: number) =>
  ctx.rules.constants.CITY?.[key] ?? fallback;
const refuse = (reason: string, params: Record<string, number> = {}): Validation => ({
  ok: false,
  reason,
  params,
});

function distance(state: Readonly<GameState>, city: City, tile: TileIndex) {
  const at = (i: TileIndex) => toAxial(tileOffset(i, state.map.width));
  return hexDistance(at(city.tile), at(tile));
}

function touches(state: Readonly<GameState>, city: City, tile: TileIndex) {
  return neighbours(state, tile).some((n) => state.map.tiles[n]!.city === city.id);
}

function claimable(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  tile: TileIndex,
) {
  return (
    state.map.tiles[tile]?.owner === null &&
    distance(state, city, tile) <= count(ctx, 'CLAIM_RADIUS', 4) &&
    !state.world.camps[tile] &&
    touches(state, city, tile)
  );
}

function frontier(state: Readonly<GameState>, city: City) {
  const tiles = new Set<TileIndex>();
  for (const [tile, entry] of state.map.tiles.entries())
    if (entry.city === city.id) for (const adjacent of neighbours(state, tile)) tiles.add(adjacent);
  return [...tiles].sort((a, b) => a - b);
}

export function nextClaimTile(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  return frontier(state, city)
    .filter((tile) => claimable(state, ctx, city, tile))
    .map((tile) => {
      const { resource } = state.map.tiles[tile]!;
      const { food, production, gold, science, culture, faith } = tileYield(
        state,
        ctx,
        tile,
        city.owner,
      );
      return {
        tile,
        distance: distance(state, city, tile),
        resource: resource !== null && resourceVisible(state, ctx.rules, resource, city.owner),
        score:
          6 * food.total +
          6 * production.total +
          3 * gold.total +
          4 * science.total +
          4 * culture.total +
          3 * faith.total,
      };
    })
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        Number(b.resource) - Number(a.resource) ||
        b.score - a.score ||
        a.tile - b.tile,
    )[0]?.tile;
}

export function requestClaimRelocation(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  tiles: ReadonlySet<TileIndex>,
) {
  ctx.requestRelocation(
    Object.values(state.units)
      .filter(({ tile }) => tiles.has(tile))
      .map(({ owner }) => owner),
  );
}

function claim(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  tile: TileIndex,
  cause: 'culture' | 'growth' | 'purchase' | 'wonder' | 'reward',
) {
  const entry = state.map.tiles[tile]!;
  entry.owner = city.owner;
  entry.city = city.id;
  requestClaimRelocation(state, ctx, new Set([tile]));
  ctx.emit(
    { type: 'TileClaimed', city: city.id, tile, cause },
    { tiles: [tile], civs: [city.owner], global: false },
  );
}

export function claimTiles(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  n: number,
  cause: 'growth' | 'wonder' | 'reward',
) {
  for (let i = 0; i < n; i++) {
    const tile = nextClaimTile(state, ctx, city);
    if (tile === undefined) return;
    claim(state, ctx, city, tile, cause);
  }
}

export function borderCulture(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  culture: number,
) {
  const percent = (ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []).reduce(
    (total, { effect }) =>
      effect.kind === 'border.pct' &&
      effect.when.length === 0 &&
      typeof effect.params.pct === 'number'
        ? total + effectAppliers['border.pct']({ pct: effect.params.pct })
        : total,
    0,
  );
  return culture + Math.floor((culture * percent) / 100);
}

export function growBorders(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  culture: number,
) {
  city.border.store += culture;
  const ring4 = count(ctx, 'RING4_COST_PERCENT', 200);
  for (;;) {
    const base =
      10 *
      (count(ctx, 'CULTURE_TILE_BASE', 8) +
        count(ctx, 'CULTURE_TILE_STEP', 4) * city.border.claimed);
    const tile = nextClaimTile(state, ctx, city);
    const high = Math.floor((base * ring4) / 100);
    if (tile === undefined) {
      city.border.store = Math.min(city.border.store, high);
      return;
    }
    const cost = distance(state, city, tile) === 4 ? high : base;
    if (city.border.store < cost) return;
    claim(state, ctx, city, tile, 'culture');
    city.border.store -= cost;
    city.border.claimed++;
  }
}

export function tilePrice(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  tile: TileIndex,
) {
  const era = (state.tech.civs[city.owner]?.known ?? []).reduce((highest, id) => {
    const eraId = ctx.rules.records[id]?.era;
    const index = typeof eraId === 'string' && ctx.rules.records[eraId]?.eraIndex;
    return typeof index === 'number' ? Math.max(highest, index) : highest;
  }, 0);
  const percent = (ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []).reduce(
    (total, { effect }) =>
      effect.kind === 'cost.pct' &&
      effect.when.length === 0 &&
      effect.params.class === 'tile' &&
      effect.params.currency === 'gold' &&
      typeof effect.params.pct === 'number'
        ? total + effect.params.pct
        : total,
    0,
  );
  const x =
    (count(ctx, 'TILE_BUY_DISTANCE_STEP', 20) * (Math.max(2, distance(state, city, tile)) - 1) +
      count(ctx, 'TILE_BUY_PER_CLAIM', 5) * city.border.claimed) *
    (100 + count(ctx, 'TILE_BUY_ERA_PERCENT', 10) * era);
  return 10 * Math.floor((5 * Math.floor((x + 250) / 500) * (100 + percent)) / 100);
}

export const purchaseTile: CommandHandler<CommandOf<'PurchaseTile'>, Ruleset> = {
  validate(state, { civ, city: id, tile }, ctx) {
    const city = state.cities[id]!;
    if (city.captureChoice) return refuse('ERR_CITY_CAPTURE_PENDING');
    if (state.civs[civ]?.kind !== 'major' || !claimable(state, ctx, city, tile))
      return refuse('ERR_CITY_TILE_NOT_PURCHASABLE');
    const price = tilePrice(state, ctx, city, tile);
    return state.civs[civ]!.gold < price
      ? refuse('ERR_CITY_NOT_ENOUGH_GOLD', { needed: price / 10 })
      : { ok: true };
  },
  apply(state, { civ, city: id, tile }, ctx) {
    const city = state.cities[id]!;
    addGold(state, ctx, civ, -tilePrice(state, ctx, city, tile), 'tile');
    claim(state, ctx, city, tile, 'purchase');
  },
  legal(state, civ) {
    return Object.values(state.cities)
      .filter(({ owner }) => owner === civ)
      .flatMap((city) =>
        frontier(state, city).map((tile): CommandOf<'PurchaseTile'> => ({
          type: 'PurchaseTile',
          civ,
          city: city.id,
          tile,
        })),
      );
  },
};

export const swapTile: CommandHandler<CommandOf<'SwapTile'>, Ruleset> = {
  validate(state, { civ, tile, toCity }, ctx) {
    const entry = state.map.tiles[tile];
    const from = entry?.city != null ? state.cities[entry.city] : undefined;
    const to = state.cities[toCity]!;
    return from?.owner === civ &&
      from.id !== toCity &&
      from.tile !== tile &&
      !state.districts.byTile[tile] &&
      !state.wonders.sites[tile] &&
      !Object.values(state.wonders.built).some((wonder) => wonder.tile === tile) &&
      distance(state, to, tile) <= count(ctx, 'WORK_RADIUS', 3) &&
      touches(state, to, tile)
      ? { ok: true }
      : refuse('ERR_CITY_SWAP_INVALID');
  },
  apply(state, { civ, tile, toCity }, ctx) {
    const entry = state.map.tiles[tile]!;
    const from = state.cities[entry.city!]!;
    from.locked = from.locked.filter((i) => i !== tile);
    entry.city = toCity;
    ctx.emit(
      { type: 'TileSwapped', tile, from: from.id, to: toCity },
      { tiles: [tile], civs: [civ], global: false },
    );
  },
  legal(state, civ) {
    return Object.values(state.cities)
      .filter(({ owner }) => owner === civ)
      .flatMap((city) =>
        frontier(state, city).map((tile): CommandOf<'SwapTile'> => ({
          type: 'SwapTile',
          civ,
          tile,
          toCity: city.id,
        })),
      );
  },
};

import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { int, rngFor } from '#core/rng.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { grantPopulation } from '#rules/cities/economy.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { isPassableLand } from '#rules/map/selectors.ts';
import { canEnterTerritory } from '#rules/movement/move.ts';
import { grantFaith } from '#rules/religion/grants.ts';
import type { CivId, TechId, UnitTypeId, VillageRewardId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { grantVillageEureka, randomEurekaFallback, randomEurekaPool } from '#rules/tech/eurekas.ts';
import { researchCost } from '#rules/tech/selectors.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { grantUnitXp, previewUnitXp } from '#rules/units/experience.ts';
import { createUnit, hasStackSlot, unitSlot } from '#rules/units/placement.ts';
import { XP_THRESHOLDS } from '#rules/units/promotions.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { isExplored } from '#rules/visibility/selectors.ts';
import { civEraIndex } from './clearCamp.ts';
import type { VillageOffer } from './slice.ts';

type Condition =
  | {
      kind:
        | 'ownsCity'
        | 'entererMilitary'
        | 'entererXpBelowMax'
        | 'eurekaPoolNotEmpty'
        | 'mapUnexplored';
    }
  | { kind: 'knowsTech'; tech: TechId }
  | { kind: 'eraAtMost'; eraIndex: number };
interface Reward {
  id: VillageRewardId;
  weight: number;
  kind: 'gold' | 'faith' | 'culture' | 'eureka' | 'map' | 'population' | 'unit' | 'xp';
  unitType: UnitTypeId | null;
  placement: 'nearestCity' | 'village' | null;
  conditions: Condition[];
}

const rewardRow = (rules: Ruleset, id: VillageRewardId) => rules.records[id] as unknown as Reward;

function distance(state: Readonly<GameState>, a: TileIndex, b: TileIndex) {
  return hexDistance(
    toAxial(tileOffset(a, state.map.width)),
    toAxial(tileOffset(b, state.map.width)),
  );
}

function orderedTiles(state: Readonly<GameState>, from: TileIndex, radius: number) {
  return state.map.tiles
    .map((_, tile) => ({ tile, dist: distance(state, from, tile) }))
    .filter(({ dist }) => dist <= radius)
    .sort((a, b) => a.dist - b.dist || a.tile - b.tile);
}

function nearestCity(state: Readonly<GameState>, civ: CivId, tile: TileIndex) {
  return Object.values(state.cities)
    .filter(({ owner }) => owner === civ)
    .sort(
      (a, b) => distance(state, tile, a.tile) - distance(state, tile, b.tile) || a.id - b.id,
    )[0];
}

function mapReveal(state: Readonly<GameState>, rules: Ruleset, civ: CivId, from: TileIndex) {
  const { WORLD } = rules.constants;
  const center = WORLD?.VILLAGE_MAP_CENTER_DIST ?? 4;
  const radius = WORLD?.VILLAGE_MAP_RADIUS ?? 4;
  return orderedTiles(state, from, center)
    .filter(({ dist }) => dist === center)
    .map(({ tile }) => {
      const tiles = orderedTiles(state, tile, radius).map((entry) => entry.tile);
      return {
        tile,
        tiles,
        unknown: tiles.filter((index) => !isExplored(state, civ, index)).length,
      };
    })
    .sort((a, b) => b.unknown - a.unknown || a.tile - b.tile)[0];
}

function offeredRows(state: Readonly<GameState>, rules: Ruleset, unit: Unit, tile: TileIndex) {
  const civ = unit.owner;
  const era = civEraIndex(state, rules, civ);
  const n = rules.constants.WORLD?.VILLAGE_OPTIONS ?? 2;
  const rows = ((rules.order.reward ?? []) as readonly VillageRewardId[])
    .map((id) => rewardRow(rules, id))
    .filter(({ conditions }) =>
      conditions.every((condition) => {
        switch (condition.kind) {
          case 'ownsCity':
            return nearestCity(state, civ, tile) !== undefined;
          case 'knowsTech':
            return state.tech.civs[civ]?.known.includes(condition.tech) === true;
          case 'eraAtMost':
            return era <= condition.eraIndex;
          case 'entererMilitary':
            return ['military', 'ship'].includes(unitSlot(rules, unit.type));
          case 'entererXpBelowMax':
            return unit.xp < (rules.constants.UNIT?.XP_MAX ?? 100);
          case 'eurekaPoolNotEmpty':
            return randomEurekaPool(state, rules, civ, era).length > 0;
          case 'mapUnexplored':
            return (
              (mapReveal(state, rules, civ, tile)?.unknown ?? 0) >=
              (rules.constants.WORLD?.VILLAGE_MAP_MIN_UNEXPLORED ?? 10)
            );
        }
      }),
    );
  const fresh = rows.filter(({ id }) => id !== state.world.lastVillageReward[civ]);
  const pool = fresh.length >= n ? fresh : rows;
  const rng = rngFor(state.meta.setup.seed, 'village', tile);
  const options: VillageRewardId[] = [];
  while (options.length < n && pool.length) {
    let draw = int(rng, 0, pool.reduce((sum, { weight }) => sum + weight, 0) - 1);
    const index = pool.findIndex(({ weight }) => (draw -= weight) < 0);
    options.push(pool.splice(index, 1)[0]!.id);
  }
  return options;
}

function unitRewardTile(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  tile: TileIndex,
  row: Reward,
  city: ReturnType<typeof nearestCity>,
) {
  const type = row.unitType!;
  const { UNIT } = rules.constants;
  const canPlace = (at: TileIndex) =>
    isPassableLand(state, at) &&
    !state.world.camps[at] &&
    hasStackSlot(state, rules, civ, type, at);
  const scoutTile =
    row.placement === 'village'
      ? orderedTiles(state, tile, UNIT?.UNIT_PLACE_RADIUS ?? 3).find(
          ({ tile: at }) =>
            canPlace(at) &&
            canEnterTerritory(state, civ, state.map.tiles[at]!.owner) &&
            !Object.values(state.units).some(
              (unit) =>
                unit.tile === at &&
                (unit.owner !== civ || unitSlot(rules, unit.type) === 'military'),
            ),
        )?.tile
      : undefined;
  const at =
    scoutTile ??
    (city &&
      (unitSlot(rules, type) === 'trader'
        ? city.tile
        : orderedTiles(state, city.tile, UNIT?.GRANT_PLACE_RADIUS ?? 6).find(
            ({ tile: candidate }) =>
              canPlace(candidate) && [null, civ].includes(state.map.tiles[candidate]!.owner),
          )?.tile));

  return at;
}

function rewardPreview(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  offer: VillageOffer,
  chosen: VillageRewardId,
) {
  const { tile } = offer;
  const { rules } = ctx;
  const row = rewardRow(rules, chosen);
  const era = civEraIndex(state, rules, civ);
  const { WORLD } = rules.constants;
  const scaled = (value: number) => scaledReward(value, era, WORLD?.VILLAGE_ERA_STEP_PCT ?? 50);
  const gold = { kind: 'gold', amount: scaled(WORLD?.VILLAGE_GOLD ?? 50) } as const;
  switch (row.kind) {
    case 'gold':
      return gold;
    case 'faith':
      return { kind: row.kind, amount: scaled(WORLD?.VILLAGE_FAITH ?? 15) } as const;
    case 'culture':
      return { kind: row.kind, amount: scaled(WORLD?.VILLAGE_CULTURE ?? 15) } as const;
    case 'population': {
      const city = nearestCity(state, civ, tile);
      return city ? ({ kind: row.kind, amount: 1, city: city.id } as const) : gold;
    }
    case 'map': {
      const reveal = mapReveal(state, rules, civ, tile);
      return { kind: row.kind, amount: reveal?.unknown ?? 0, tiles: reveal?.tiles ?? [] } as const;
    }
    case 'eureka': {
      const pool = randomEurekaPool(state, rules, civ, era);
      if (!pool.length)
        return { kind: 'science', amount: randomEurekaFallback(state, rules, civ), era } as const;
      const percent = rules.constants.TECH?.EUREKA_PERCENT ?? 30;
      const total = pool.reduce(
        (sum, { id }) => sum + (researchCost(state, rules, civ, id) ?? 0),
        0,
      );
      return {
        kind: row.kind,
        era,
        percent,
        meanScience: (total * percent) / (100 * pool.length),
      } as const;
    }
    case 'xp': {
      const unit = state.units[offer.unit];
      if (unit?.owner !== civ) return gold;
      const base = WORLD?.VILLAGE_XP ?? 10;
      const after = previewUnitXp(state, ctx, unit, base);
      return {
        kind: row.kind,
        unit: unit.id,
        base,
        amount: after - unit.xp,
        level: XP_THRESHOLDS.some((threshold) => unit.xp < threshold && after >= threshold),
      } as const;
    }
    case 'unit': {
      const city = nearestCity(state, civ, tile);
      const at = unitRewardTile(state, rules, civ, tile, row, city);
      const type = row.unitType!;
      const { charges, cost, moves } = rules.records[type] ?? {};
      if (at === undefined || typeof charges !== 'number' || typeof moves !== 'number') return gold;
      return {
        kind: row.kind,
        type,
        tile: at,
        city: city?.id ?? null,
        charges,
        cost: typeof cost === 'number' ? cost : 0,
        military: unitSlot(rules, type) === 'military',
      } as const;
    }
  }
}

function scaledReward(value: number, era: number, step: number) {
  return Math.floor((value * 10 * (100 + step * era)) / 100);
}

function villageGold(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  const { WORLD } = rules.constants;
  return scaledReward(
    WORLD?.VILLAGE_GOLD ?? 50,
    civEraIndex(state, rules, civ),
    WORLD?.VILLAGE_ERA_STEP_PCT ?? 50,
  );
}

export function villageOfferPreview(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  reward: VillageRewardId,
) {
  const offer = state.world.villageOffers[civ];
  if (offer?.options.includes(reward)) return rewardPreview(state, ctx, civ, offer, reward);
}

function grant(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  offer: VillageOffer,
  chosen: VillageRewardId,
) {
  const { tile } = offer;
  const preview = rewardPreview(state, ctx, civ, offer, chosen);
  let actual = preview.kind === 'gold' ? 'reward.gold' : chosen;
  switch (preview.kind) {
    case 'gold':
      addGold(state, ctx, civ, preview.amount, 'village');
      break;
    case 'faith':
      grantFaith(state, civ, preview.amount);
      break;
    case 'culture':
      ctx.emit(
        {
          type: 'EffectGranted',
          target: { kind: 'civ', civ },
          effect: { kind: 'culture', scope: 'civ', params: { amount: preview.amount }, when: [] },
          source: { kind: 'system', id: chosen, civ, city: null },
        },
        { tiles: [tile], civs: [civ], global: false },
      );
      break;
    case 'population':
      grantPopulation(state, ctx, state.cities[preview.city]!);
      break;
    case 'map':
      revealTiles(state, ctx, civ, preview.tiles);
      break;
    case 'science':
    case 'eureka':
      grantVillageEureka(
        state,
        ctx,
        civ,
        preview.era,
        rngFor(state.meta.setup.seed, 'village', tile, 'eureka'),
      );
      break;
    case 'xp':
      grantUnitXp(state, ctx, state.units[preview.unit]!, preview.base);
      break;
    case 'unit':
      if (
        createUnit(state, ctx, {
          owner: civ,
          type: preview.type,
          tile: preview.tile,
          cause: 'reward',
          charges: initialCharges(state, ctx, civ, preview.type, preview.charges),
          xpBonusPct: 0,
          movesBonus: 0,
          homeCity: preview.city,
        }) === null
      ) {
        addGold(state, ctx, civ, villageGold(state, ctx.rules, civ), 'village');
        actual = 'reward.gold';
      }
      break;
  }
  state.world.lastVillageReward[civ] = chosen;
  state.world.villageOffers[civ] = null;
  ctx.emit(
    { type: 'VillageRewardGranted', civ, tile, reward: actual },
    { tiles: [tile], civs: [civ], global: false },
  );
}

export function enterVillage(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  tile: TileIndex,
) {
  const civ = unit.owner;
  const seat = state.civs[civ];
  if (!seat?.alive || seat.kind !== 'major' || unitSlot(ctx.rules, unit.type) === 'trader') return;
  const at = state.world.villages.indexOf(tile);
  if (at < 0 || state.world.villageOffers[civ]) return;
  state.world.villages.splice(at, 1);
  const scope = { tiles: [tile], civs: [civ], global: false };
  const stats = (state.stats[civ] ??= {});
  stats['world.villages_entered'] = (stats['world.villages_entered'] ?? 0) + 1;
  ctx.emit({ type: 'TileChanged', tile, fields: ['village'] }, scope);
  ctx.emit({ type: 'VillageEntered', civ, tile, unit: unit.id }, scope);
  const options = offeredRows(state, ctx.rules, unit, tile);
  if (ctx.rules.records[unit.type]?.class === 'uclass.recon')
    grantUnitXp(state, ctx, unit, ctx.rules.constants.UNIT?.XP_RECON_VILLAGE ?? 5);
  const offer = { tile, unit: unit.id, options };
  if (options.length === 1) grant(state, ctx, civ, offer, options[0]!);
  else if (options.length > 1) {
    state.world.villageOffers[civ] = offer;
    ctx.emit({ type: 'VillageOfferMade', civ, tile, options }, scope);
  }
}

export const chooseVillageReward: CommandHandler<CommandOf<'ChooseVillageReward'>, Ruleset> = {
  validate(state, { civ, reward }) {
    const offer = state.world.villageOffers[civ];
    if (!offer) return { ok: false, reason: 'ERR_WORLD_NO_OFFER', params: {} };
    return offer.options.includes(reward)
      ? { ok: true }
      : { ok: false, reason: 'ERR_WORLD_NOT_OFFERED', params: { reward } };
  },
  apply(state, { civ, reward }, ctx) {
    grant(state, ctx, civ, state.world.villageOffers[civ]!, reward);
  },
  legal: (state, civ) =>
    (state.world.villageOffers[civ]?.options ?? []).map((reward) => ({
      type: 'ChooseVillageReward',
      civ,
      reward,
    })),
};

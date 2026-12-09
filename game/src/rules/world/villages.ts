import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { int, rngFor } from '#core/rng.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { grantPopulation } from '#rules/cities/economy.ts';
import { grantCulture } from '#rules/culture/grants.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { isPassableLand } from '#rules/map/selectors.ts';
import { canEnterTerritory } from '#rules/movement/move.ts';
import { grantFaith } from '#rules/religion/grants.ts';
import type { CivId, TechId, UnitTypeId, VillageRewardId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { grantVillageEureka, randomEurekaPool } from '#rules/tech/eurekas.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { grantUnitXp } from '#rules/units/experience.ts';
import { createUnit, hasStackSlot, unitSlot } from '#rules/units/placement.ts';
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

function grant(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  offer: VillageOffer,
  chosen: VillageRewardId,
) {
  const { tile } = offer;
  const row = rewardRow(ctx.rules, chosen);
  const era = civEraIndex(state, ctx.rules, civ);
  const { WORLD, UNIT } = ctx.rules.constants;
  const scaled = (value: number) =>
    Math.floor((value * 10 * (100 + (WORLD?.VILLAGE_ERA_STEP_PCT ?? 50) * era)) / 100);
  const city = nearestCity(state, civ, tile);
  const enterer = state.units[offer.unit];
  let actual = chosen;
  switch (row.kind) {
    case 'gold':
      break;
    case 'faith':
      grantFaith(state, civ, scaled(WORLD?.VILLAGE_FAITH ?? 15));
      break;
    case 'culture':
      grantCulture(state, civ, scaled(WORLD?.VILLAGE_CULTURE ?? 15));
      break;
    case 'population':
      if (city) grantPopulation(state, ctx, city);
      else actual = 'reward.gold';
      break;
    case 'eureka':
      grantVillageEureka(
        state,
        ctx,
        civ,
        era,
        rngFor(state.meta.setup.seed, 'village', tile, 'eureka'),
      );
      break;
    case 'map': {
      const reveal = mapReveal(state, ctx.rules, civ, tile);
      if (reveal) revealTiles(state, ctx, civ, reveal.tiles);
      break;
    }
    case 'xp':
      if (enterer?.owner === civ) grantUnitXp(state, ctx, enterer, WORLD?.VILLAGE_XP ?? 10);
      else actual = 'reward.gold';
      break;
    case 'unit': {
      const type = row.unitType!;
      const canPlace = (at: TileIndex) =>
        isPassableLand(state, at) &&
        !state.world.camps[at] &&
        hasStackSlot(state, ctx.rules, civ, type, at);
      const scoutTile =
        row.placement === 'village'
          ? orderedTiles(state, tile, UNIT?.UNIT_PLACE_RADIUS ?? 3).find(
              ({ tile: at }) =>
                canPlace(at) &&
                canEnterTerritory(state, civ, state.map.tiles[at]!.owner) &&
                !Object.values(state.units).some(
                  (unit) =>
                    unit.tile === at &&
                    (unit.owner !== civ || unitSlot(ctx.rules, unit.type) === 'military'),
                ),
            )?.tile
          : undefined;
      const at =
        scoutTile ??
        (city &&
          (unitSlot(ctx.rules, type) === 'trader'
            ? city.tile
            : orderedTiles(state, city.tile, UNIT?.GRANT_PLACE_RADIUS ?? 6).find(
                ({ tile: candidate }) =>
                  canPlace(candidate) && [null, civ].includes(state.map.tiles[candidate]!.owner),
              )?.tile));
      const charges = ctx.rules.records[type]?.charges;
      if (
        at === undefined ||
        typeof charges !== 'number' ||
        createUnit(state, ctx, {
          owner: civ,
          type,
          tile: at,
          cause: 'reward',
          charges: initialCharges(state, ctx, civ, type, charges),
          xpBonusPct: 0,
          movesBonus: 0,
          homeCity: city?.id ?? null,
        }) === null
      )
        actual = 'reward.gold';
      break;
    }
  }
  if (actual === 'reward.gold')
    addGold(state, ctx, civ, scaled(WORLD?.VILLAGE_GOLD ?? 50), 'village');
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

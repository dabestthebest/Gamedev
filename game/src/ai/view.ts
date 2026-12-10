import { createBitset, decodeBitset, hasBit } from '#core/bitset.ts';
import { hexDistance, tileNeighbour, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  amenitySurplus,
  baseDistrictType,
  canBuildImprovement,
  canPlunderTrader,
  cityHousing,
  cityYields,
  chopAmount,
  districtEra,
  districtActive,
  getBlockers,
  goldBalance,
  isVisible,
  legalCommands,
  predict,
  productionRemaining,
  reachablePaths,
  resourceVisible,
  unitSlot,
  villageOfferPreview,
} from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import { dangerSelector } from '#rules/combat/selectors.ts';
import { districtCost } from '#rules/districts/selectors.ts';
import { isImpassableTerrain, isWater, isWorkable, neighbours } from '#rules/map/selectors.ts';
import { canEmbark, canEnterOcean, canEnterTerritory } from '#rules/movement/selectors.ts';
import { improvementTriggersEureka } from '#rules/tech/improvements/selectors.ts';
import { resourcesOf } from '#rules/tiles/selectors.ts';
import { hasFreeResourceSlot, shortages, upgradePreview } from '#rules/units/selectors.ts';
import { AMENITY_VALUE, GPP_VALUE, LUMP_TURNS, chooseAIPantheon } from './pantheons.ts';
import type { PantheonValues } from './pantheons.ts';
import { tradeView } from './tradeView.ts';
import { chooseVillageReward } from './villageRewards.ts';

export function aiView(
  state: Readonly<GameState>,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
) {
  const { width, height, tiles } = state.map;
  const own = state.civs[civ];
  const legal = () => legalCommands(state, civ, ctx);
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  const visible = (tile: number) => isVisible(ctx, civ, tile);
  const bits =
    own?.kind === 'major'
      ? decodeBitset(own.explored, width * height)
      : createBitset(width * height);
  const explored = (tile: number) => hasBit(bits, tile);
  const ownUnits = () => Object.values(state.units).filter(({ owner }) => owner === civ);
  const known = (tile: number) => (visible(tile) ? tiles[tile] : own?.seen[tile]);
  const passable = (tile: number, naval = false) => {
    const row = tiles[tile];
    const knowledge = known(tile);
    return (
      !!row &&
      !!knowledge &&
      explored(tile) &&
      !isImpassableTerrain({ ...row, feature: knowledge.feature }) &&
      isWater(state, tile) === naval
    );
  };
  const distance = (a: number, b: number) =>
    hexDistance(toAxial(tileOffset(a, width)), toAxial(tileOffset(b, width)));
  const hostile = (owner: number) =>
    owner !== civ &&
    (['barbarian', 'freeCities'].includes(state.civs[owner]?.kind ?? '') ||
      state.diplomacy.pairs[`${Math.min(civ, owner)}:${Math.max(civ, owner)}`]?.status === 'war');
  let danger: ReturnType<typeof dangerSelector> | undefined;
  const resourceSlots = new Map<Parameters<typeof hasFreeResourceSlot>[3], boolean>();
  let resources: ReturnType<typeof resourcesOf> | undefined;
  const landMilitary = () =>
    ownUnits().filter((unit) => unitSlot(ctx.rules, unit.type) === 'military');
  const militaryTarget = () => {
    const AI = ctx.rules.constants.AI!;
    const aggression = (state.ai[civ]?.numbers['pers.aggression'] ?? 100) / 100;
    const domination = state.ai[civ]?.focus === 'domination';
    const metHostile = state.civs.some((other) => {
      if (other.id === civ || !other.alive || other.kind !== 'major') return false;
      const pair = state.diplomacy.pairs[`${Math.min(civ, other.id)}:${Math.max(civ, other.id)}`];
      return pair?.met != null && (other.isHuman || pair.status === 'war');
    });
    return Math.min(
      AI?.MIL_CAP_MAX ?? 25,
      (AI?.MIL_CAP_BASE ?? 4) + (AI?.MIL_CAP_PER_CITY ?? 2) * cities.length,
      cities.length +
        Number(metHostile) +
        Math.floor(
          cities.length *
            (AI!.MIL_RESERVE_PER_CITY_PCT! / 100) *
            aggression *
            (domination ? AI!.MIL_DOMINATION_MULT! / 100 : 1),
        ),
    );
  };
  const scoutScore = (tile: number) => {
    let reveals = 0;
    for (const dir of [0, 1, 2, 3, 4, 5] as const) {
      const neighbour = tileNeighbour(tile, dir, width, height);
      if (neighbour !== null && !hasBit(bits, neighbour)) reveals++;
    }
    const hills = isVisible(ctx, civ, tile) && tiles[tile]!.relief === 'hills';
    return { reveals, hills: Number(hills) };
  };
  const leader = own?.leader ? ctx.rules.records[own.leader] : undefined;
  const religionWeight =
    typeof leader?.religionWeight === 'number' ? leader.religionWeight / 10 : 1;
  function pantheonValues(): PantheonValues {
    const rules = ctx.rules;
    const ai = rules.constants.AI;
    const focus = state.ai[civ]?.focus;
    const productionWeight =
      focus === 'domination' ? 1.5 : focus === 'science' || focus === 'culture' ? 1.2 : 1;
    const faithWeight = ((focus === 'culture' ? 0.8 : 0.5) * (religionWeight + 1)) / 2;
    const values = {
      'bel.earth_spirits': 0,
      'bel.sacred_path': 0,
      'bel.stone_circles': 0,
      'bel.fertility_rites': 0,
      'bel.river_goddess': 0,
      'bel.city_patron_goddess': 0,
      'bel.divine_spark': 0,
      'bel.god_of_the_forge': 0,
      'bel.god_of_the_sea': 0,
    };
    const early =
      districtEra(state, rules, civ) <= Number(rules.records['era.classical']?.eraIndex);
    const sites = Object.values(state.districts.byTile);
    const plannedCities = (state.ai[civ]?.settleTargets ?? []).slice(
      0,
      cities
        .flatMap(({ queue }) => queue)
        .filter((item) => item.kind === 'unit' && item.id === 'unit.settler').length,
    );
    const builder = rules.records['unit.builder']?.cost;
    if (typeof builder === 'number')
      values['bel.fertility_rites'] =
        ((builder + (own?.buildersTrained ?? 0) * (rules.constants.TILE?.BUILDER_COST_STEP ?? 30)) *
          4) /
        10 /
        LUMP_TURNS;
    for (const city of cities) {
      const yields = cityYields(state, ctx, city);
      values['bel.fertility_rites'] += (1.5 * Math.max(0, yields.food.total)) / 100;
      const production = (yields.production.total * productionWeight) / 10;
      const districtSites = sites.filter((site) => site.city === city.id);
      if (!districtSites.some(({ type, complete }) => complete && rules.records[type]?.specialty))
        values['bel.city_patron_goddess'] += 0.3 * 0.25 * production;
      if (early) values['bel.god_of_the_forge'] += 0.25 * 0.2 * production;

      const plans = new Map<number, string>();
      for (const [tile, type] of Object.entries(state.ai[civ]?.cityPlans[city.id] ?? {}))
        plans.set(Number(tile), baseDistrictType(rules, type));
      for (const site of districtSites) {
        if (districtActive(state, rules, site) || !site.complete)
          plans.set(site.tile, baseDistrictType(rules, site.type));
        else plans.delete(site.tile);
      }
      for (const type of new Set(plans.values()))
        if (['dist.holy_site', 'dist.campus', 'dist.theater_square'].includes(type))
          values['bel.divine_spark'] += GPP_VALUE;
      const holySite = [...plans].find(([, type]) => type === 'dist.holy_site')?.[0];
      if (holySite === undefined) continue;
      for (const tile of neighbours(state, holySite)) {
        const cell = known(tile);
        if (!cell || !explored(tile)) continue;
        const { terrain, relief } = tiles[tile]!;
        if (relief !== 'mountain' && ['ter.desert', 'ter.tundra', 'ter.snow'].includes(terrain))
          values['bel.earth_spirits'] += faithWeight;
        if (cell.feature === 'feat.rainforest' || cell.feature === 'feat.marsh')
          values['bel.sacred_path'] += faithWeight;
      }
      if (explored(holySite) && tiles[holySite]?.rivers) {
        const needed = Math.min(2, Math.max(0, -amenitySurplus(state, ctx, city)));
        const tight = city.population >= cityHousing(state, ctx, city) - 1;
        values['bel.river_goddess'] +=
          needed * AMENITY_VALUE +
          2 * (tight ? (ai?.HOUSING_VALUE_TIGHT ?? 4) : (ai?.HOUSING_VALUE_LOOSE ?? 1));
      }
    }
    for (let tile = 0; tile < tiles.length; tile++) {
      if (!explored(tile)) continue;
      const cell = known(tile);
      if (
        !cell ||
        !(
          cell.owner === civ ||
          (cell.owner === null &&
            plannedCities.some(
              (center) => distance(center, tile) <= (rules.constants.CITY?.WORK_RADIUS ?? 3),
            ))
        )
      )
        continue;
      if (
        (visible(tile) ? state.districts.byTile[tile] : own?.seen[tile]?.district) ||
        cities.some((city) => city.tile === tile) ||
        !isWorkable(state, tile)
      )
        continue;
      const resource =
        cell.resource && resourceVisible(state, rules, cell.resource, civ)
          ? rules.records[cell.resource]
          : undefined;
      if (
        cell.improvement === 'imp.quarry' ||
        (resource && (cell.resource === 'res.stone' || cell.resource === 'res.marble'))
      )
        values['bel.stone_circles'] += 2 * faithWeight;
      if (
        cell.improvement === 'imp.fishing_boats' ||
        resource?.waterImprovement === 'imp.fishing_boats'
      )
        values['bel.god_of_the_sea'] += productionWeight;
    }
    return values;
  }
  return {
    major: own?.kind === 'major',
    turn: state.meta.turn,
    memory: state.ai[civ],
    research: state.tech.civs[civ]?.queue ?? [],
    cities,
    management: {
      gold: () => own?.gold ?? 0,
      deficitTurns: own?.deficitTurns ?? 0,
      era: () => districtEra(state, ctx.rules, civ),
      culture: state.culture.civs[civ],
      policyOrder: (own?.leader && ctx.rules.records[own.leader]?.policyOrder) as
        readonly string[] | undefined,
      isGarrison: (unit: GameState['units'][number]) => {
        const type = ctx.rules.records[unit.type]?.class;
        return (
          !unit.embarked &&
          (type === 'uclass.melee' || type === 'uclass.anti_cavalry') &&
          cities.some((city) => city.tile === unit.tile)
        );
      },
      upgrade: (unit: GameState['units'][number]) => upgradePreview(state, ctx, unit),
      shortages: () => shortages(state, ctx, civ),
      goldBalance: () => goldBalance(state, ctx, civ).total,
      hostileMajor: (owner: number) => state.civs[owner]?.kind === 'major' && hostile(owner),
      chopSavesTurn: (city: GameState['cities'][number], tile: number) => {
        const item = city.queue[0];
        if (
          !item ||
          (item.kind !== 'district' && (item.kind !== 'unit' || item.id !== 'unit.settler'))
        )
          return false;
        const site = item.kind === 'district' ? state.districts.byTile[item.tile] : undefined;
        const remaining =
          (item.kind === 'district'
            ? site && !site.complete
              ? site.cost - site.progress
              : districtCost(state, ctx, city, item.id).total
            : productionRemaining(state, ctx.rules, city, item)) - city.overflow;
        const gain = chopAmount(state, ctx, civ, tile).production;
        if (remaining <= 0 || gain <= 0) return false;
        if (gain >= remaining) return true;
        const production = cityYields(state, ctx, city).production.total;
        const ground = tiles[tile];
        const nextProduction =
          ground?.feature && city.worked.includes(tile)
            ? cityYields(
                {
                  ...state,
                  map: { ...state.map, tiles: tiles.with(tile, { ...ground, feature: null }) },
                },
                ctx,
                city,
              ).production.total
            : production;
        return (
          nextProduction > 0 &&
          (production <= 0 ||
            Math.ceil((remaining - gain) / nextProduction) < Math.ceil(remaining / production))
        );
      },
    },
    automation: {
      rules: ctx.rules,
      ownUnits,
      mapSize: state.meta.setup.mapSize,
      harborTiles: (city: number) =>
        Object.values(state.districts.byTile).flatMap(({ tile, city: id, complete, type }) =>
          id === city &&
          state.cities[id]?.owner === civ &&
          complete &&
          (ctx.rules.records[type]?.flags as Record<string, boolean> | undefined)?.spawnsNaval
            ? [tile]
            : [],
        ),
      knownTiles: () => tiles.flatMap((_, tile) => (explored(tile) ? [tile] : [])),
      known,
      visibleTile: (tile: number) => (visible(tile) ? tiles[tile] : undefined),
      canPlaceRoad: (tile: number) => {
        const observed = visible(tile);
        if (observed) return isWorkable(state, tile) && !tiles[tile]?.naturalWonder;
        const seen = own?.seen[tile];
        return !!seen && !seen.district && !seen.wonder;
      },
      neighbours: (tile: number) => neighbours(state, tile),
      distance,
      village: (tile: number) =>
        visible(tile) ? state.world.villages.includes(tile) : !!own?.seen[tile]?.village,
      reachable: (id: number) => reachablePaths(state, ctx, id, visible),
      passable,
      canEnter: (tile: number) => {
        const row = known(tile);
        return !!row && canEnterTerritory(state, civ, row.owner);
      },
      canTravel: (unit: GameState['units'][number], tile: number) => {
        const ship = unitSlot(ctx.rules, unit.type) === 'ship';
        return (
          (!ship && passable(tile)) ||
          ((ship || canEmbark(state, unit)) &&
            passable(tile, true) &&
            (tiles[tile]!.terrain !== 'ter.ocean' || canEnterOcean(state, unit, ship)))
        );
      },
      hostileMilitary: () =>
        Object.values(state.units).filter(
          ({ owner, tile, type }) =>
            visible(tile) &&
            hostile(owner) &&
            unitSlot(ctx.rules, type) !== 'civilian' &&
            unitSlot(ctx.rules, type) !== 'trader',
        ),
      plans: state.ai[civ]?.cityPlans ?? {},
      researched: state.tech.civs[civ]?.known ?? [],
      protectedSites: new Set([
        ...Object.entries(state.wonders.sites)
          .filter(([, { city }]) => state.cities[city]?.owner === civ)
          .map(([tile]) => Number(tile)),
        ...Object.values(state.districts.byTile)
          .filter(({ city }) => state.cities[city]?.owner === civ)
          .map(({ tile }) => tile),
      ]),
      resource: (tile: number) => {
        const id = known(tile)?.resource;
        return id && resourceVisible(state, ctx.rules, id, civ) ? id : null;
      },
      canImprove: (
        unit: GameState['units'][number],
        improvement: Extract<Command, { type: 'BuildImprovement' }>['improvement'],
      ) => canBuildImprovement(state, ctx, unit, improvement).ok,
      improvementEureka: (
        tile: number,
        improvement: Extract<Command, { type: 'BuildImprovement' }>['improvement'],
      ) => visible(tile) && improvementTriggersEureka(state, ctx, civ, tile, improvement),
      hasFreeResourceSlot: (resource: Parameters<typeof hasFreeResourceSlot>[3]) => {
        if (!resourceSlots.has(resource))
          resourceSlots.set(resource, hasFreeResourceSlot(state, ctx, civ, resource));
        return resourceSlots.get(resource)!;
      },
      hasResourceSource: (id: keyof ReturnType<typeof resourcesOf>) =>
        ((resources ??= resourcesOf(state, ctx, civ))[id] ?? 0) > 0,
      housing: (city: GameState['cities'][number]) => cityHousing(state, ctx, city),
      amenities: (city: GameState['cities'][number]) => amenitySurplus(state, ctx, city),
      trade: (unit: number) => tradeView(state, civ, unit, ctx),
      landMilitary,
      militaryTarget,
    },
    settlers: Object.values(state.units).filter(
      ({ owner, type }) => owner === civ && type === 'unit.settler',
    ),
    explored,
    dangerTo: (unit: GameState['units'][number], tile: number) =>
      (danger ??= dangerSelector(state, civ, ctx, explored))(unit, tile),
    legal,
    pantheonChoice: () =>
      getBlockers(state, civ, ctx).some(({ kind }) => kind === 'pantheon')
        ? chooseAIPantheon(legal(), pantheonValues)
        : undefined,
    villageChoice: () => {
      if (!state.world.villageOffers[civ]) return undefined;
      const choices = legal().flatMap((command) => {
        if (command.type !== 'ChooseVillageReward') return [];
        const preview = villageOfferPreview(state, ctx, civ, command.reward);
        return preview ? [{ command, preview }] : [];
      });
      return chooseVillageReward(
        choices,
        ctx.rules.order.reward ?? [],
        religionWeight,
        landMilitary().length > militaryTarget(),
      );
    },
    visible,
    scoutScore,
    raids:
      own?.kind === 'barbarian'
        ? {
            width,
            constants: ctx.rules.constants.AI,
            home: (id: number) => state.world.homes[id],
            cityTile: (id: number) => state.cities[id]?.tile,
            camps: () => Object.values(state.world.camps),
            ownUnit: (id: number) => (state.units[id]?.owner === civ ? state.units[id] : undefined),
            ownUnits: () => Object.values(state.units).filter(({ owner }) => owner === civ),
            visibleUnits: () => Object.values(state.units).filter(({ tile }) => visible(tile)),
            canPlunderTrader: (unit: GameState['units'][number]) =>
              visible(unit.tile) && canPlunderTrader(state, ctx, unit, civ),
            visibleCities: () => Object.values(state.cities).filter(({ tile }) => visible(tile)),
            tile: (index: number) => (visible(index) ? tiles[index] : undefined),
            neighbours: (index: number) => neighbours(state, index),
            type: (type: string) => ctx.rules.records[type],
            reachable: (id: number) => reachablePaths(state, ctx, id, visible),
            predict: (command: Parameters<typeof predict>[2]) => predict(state, ctx, command),
          }
        : null,
  };
}

import { createBitset, decodeBitset, hasBit } from '#core/bitset.ts';
import { hexDistance, tileNeighbour, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  amenitySurplus,
  attitude,
  baseDistrictType,
  canBuildImprovement,
  canPlunderTrader,
  cityHousing,
  cityYields,
  computeVisible,
  dealValue,
  chopAmount,
  districtEra,
  districtActive,
  faithPrice,
  foundedReligion,
  getBlockers,
  goldBalance,
  greatPeopleDashboard,
  isVisible,
  isUntrustworthy,
  legalCommands,
  levyPrice,
  lineOfSight,
  militaryPower,
  missionaryAttrition,
  peaceSuggest,
  patronagePrice,
  loyaltyOf,
  predict,
  productionRemaining,
  promiseBreaks,
  reachablePaths,
  referenceUnitRoute,
  religiousPrice,
  researchCost,
  resourceVisible,
  spreadPreview,
  stateReligion,
  suzerainMargin,
  suzerainOf,
  tradableItems,
  treaties,
  unitDefender,
  unitProductionCost,
  unitSlot,
  unitSpawnTile,
  validateCommand,
  villageOfferPreview,
  warRecord,
  warScore,
  wouldAccept,
} from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import { dangerSelector } from '#rules/combat/selectors.ts';
import { districtCost } from '#rules/districts/selectors.ts';
import { denouncedEither, isMet, viewOf } from '#rules/diplomacy/selectors.ts';
import { meetsSite } from '#rules/greatpeople/selectors.ts';
import {
  isCoastal,
  isImpassableTerrain,
  isWater,
  isWorkable,
  neighbours,
} from '#rules/map/selectors.ts';
import { atWar, canEmbark, canEnterOcean, canEnterTerritory } from '#rules/movement/selectors.ts';
import type { PressureWorld } from '#rules/religion/selectors.ts';
import { improvementTriggersEureka } from '#rules/tech/improvements/selectors.ts';
import { civEra, eurekaPool, futureTechCost, hasEureka, techRow } from '#rules/tech/selectors.ts';
import { availableCopies, resourcesOf } from '#rules/tiles/selectors.ts';
import { hasFreeResourceSlot, shortages, upgradePreview } from '#rules/units/selectors.ts';
import { chooseAIPantheon } from './pantheons.ts';
import type { PantheonValues } from './pantheons.ts';
import { landingRoutes } from './landingRoutes.ts';
import { chooseAIReligion } from './religions.ts';
import { strategyView } from './strategyView.ts';
import { tradeView } from './tradeView.ts';
import { chooseVillageReward } from './villageRewards.ts';

type ResourceId = Parameters<typeof hasFreeResourceSlot>[3];

export function aiView(
  state: Readonly<GameState>,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  memory = state.ai[civ],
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
  let observedMap: GameState['map'] | undefined;
  const canObserveFrom = (origin: number, target: number, radius: number) => {
    observedMap ??= {
      ...state.map,
      tiles: tiles.map((tile, at) => {
        const observation = known(at);
        return observation
          ? { ...tile, feature: observation.feature }
          : { ...tile, terrain: 'ter.grassland', relief: 'mountain', feature: null };
      }),
    };
    return lineOfSight({ map: observedMap }, origin, radius).has(target);
  };
  const passable = (tile: number, naval = false) => {
    const row = tiles[tile];
    const knowledge = known(tile);
    return (
      !!row &&
      !!knowledge &&
      (visible(tile) || explored(tile)) &&
      !isImpassableTerrain({ ...row, feature: knowledge.feature }) &&
      isWater(state, tile) === naval
    );
  };
  const distance = (a: number, b: number) =>
    hexDistance(toAxial(tileOffset(a, width)), toAxial(tileOffset(b, width)));
  const researched = state.tech.civs[civ]?.known ?? [];
  const tuning = ctx.rules.constants.AIOPERATIONS;
  const landing =
    tuning && researched.includes('tech.shipbuilding')
      ? landingRoutes(
          cities.map(({ tile }) => tile),
          (tile) => neighbours(state, tile),
          distance,
          (tile) =>
            passable(tile, true) &&
            (tiles[tile]!.terrain !== 'ter.ocean' || researched.includes('tech.navigation')),
          (tile, target) => passable(tile) && tiles[tile]!.landmass === tiles[target]?.landmass,
          tuning.LANDING_MAX_WATER!,
          tuning.LANDING_RADIUS!,
        )
      : () => undefined;
  const hostile = (owner: number) =>
    owner !== civ &&
    (['barbarian', 'freeCities'].includes(state.civs[owner]?.kind ?? '') ||
      state.diplomacy.pairs[`${Math.min(civ, owner)}:${Math.max(civ, owner)}`]?.status === 'war');
  const metHostile = () =>
    state.civs.some((other) => {
      if (other.id === civ || !other.alive || other.kind !== 'major') return false;
      const pair = state.diplomacy.pairs[`${Math.min(civ, other.id)}:${Math.max(civ, other.id)}`];
      if (pair?.met == null) return false;
      const band = attitude(state, ctx.rules, other.id, civ)?.band;
      return other.isHuman || pair.status === 'war' || band === 'unfriendly' || band === 'hostile';
    });
  let danger: ReturnType<typeof dangerSelector> | undefined;
  const dangerTo = (unit: GameState['units'][number], tile: number) =>
    (danger ??= dangerSelector(state, civ, ctx, explored))(unit, tile);
  const resourceSlots = new Map<Parameters<typeof hasFreeResourceSlot>[3], boolean>();
  let resources: ReturnType<typeof resourcesOf> | undefined;
  const landMilitary = () =>
    ownUnits().filter((unit) => unitSlot(ctx.rules, unit.type) === 'military');
  const militaryTarget = (threatenedCities?: number) => {
    const AI = ctx.rules.constants.AI!;
    const aggression = (memory?.numbers['pers.aggression'] ?? 100) / 100;
    const domination = memory?.focus === 'domination';
    const metHostile = state.civs.some((other) => {
      if (other.id === civ || !other.alive || other.kind !== 'major') return false;
      const pair = state.diplomacy.pairs[`${Math.min(civ, other.id)}:${Math.max(civ, other.id)}`];
      return pair?.met != null && (other.isHuman || pair.status === 'war');
    });
    const garrisonNeed = cities.length + Number(metHostile);
    return Math.min(
      AI?.MIL_CAP_MAX ?? 25,
      (AI?.MIL_CAP_BASE ?? 4) + (AI?.MIL_CAP_PER_CITY ?? 2) * cities.length,
      threatenedCities !== undefined && memory?.posture === 'defend'
        ? garrisonNeed + threatenedCities + 2
        : garrisonNeed +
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
    const ai = rules.constants.AI!;
    const focus = memory?.focus;
    const weights = rules.constants.AIPLANNING;
    const productionWeight =
      (focus ? (weights?.[`${focus.toUpperCase()}_W_PRODUCTION`] ?? 100) : 100) / 100;
    const faithWeight =
      ((focus ? (weights?.[`${focus.toUpperCase()}_W_FAITH`] ?? 50) : 50) * (religionWeight + 1)) /
      200;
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
    const plannedCities = (memory?.settleTargets ?? []).slice(
      0,
      cities
        .flatMap(({ queue }) => queue)
        .filter((item) => item.kind === 'unit' && item.id === 'unit.settler').length,
    );
    const builder = unitProductionCost(state, rules, civ, 'unit.builder');
    if (typeof builder === 'number')
      values['bel.fertility_rites'] = (builder * 4) / 10 / ai.LUMP_TURNS!;
    for (const city of cities) {
      const yields = cityYields(state, ctx, city);
      values['bel.fertility_rites'] += (1.5 * Math.max(0, yields.food.total)) / 100;
      const production = (yields.production.total * productionWeight) / 10;
      const districtSites = sites.filter((site) => site.city === city.id);
      if (!districtSites.some(({ type, complete }) => complete && rules.records[type]?.specialty))
        values['bel.city_patron_goddess'] += 0.3 * 0.25 * production;
      if (early) values['bel.god_of_the_forge'] += 0.25 * 0.2 * production;

      const plans = new Map<number, string>();
      for (const [tile, type] of Object.entries(memory?.cityPlans[city.id] ?? {}))
        plans.set(Number(tile), baseDistrictType(rules, type));
      for (const site of districtSites) {
        if (districtActive(state, rules, site) || !site.complete)
          plans.set(site.tile, baseDistrictType(rules, site.type));
        else plans.delete(site.tile);
      }
      for (const type of new Set(plans.values()))
        if (['dist.holy_site', 'dist.campus', 'dist.theater_square'].includes(type))
          values['bel.divine_spark'] += ai.GPP_VALUE! / 10;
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
          needed * ai.AMENITY_VALUE! +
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
  function religionChoice(enhance = false) {
    const choices = legal().filter(
      (command): command is Extract<Command, { type: 'FoundReligion' | 'EnhanceReligion' }> =>
        enhance ? command.type === 'EnhanceReligion' : command.type === 'FoundReligion',
    );
    if (!choices.length) return undefined;
    const { rules } = ctx;
    const ownCities = new Set(cities.map(({ id }) => id));
    const seenCities = Object.values(state.cities).filter(
      ({ id, tile }) => ownCities.has(id) || visible(tile),
    );
    const seen = new Set(seenCities.map(({ id }) => id));
    const religions = Object.values(state.religion.religions);
    const founded = religions.find(({ founder }) => founder === civ)?.id;
    const holyCities = new Map(religions.map(({ id, holyCity }) => [holyCity, id]));
    const districts = Object.values(state.districts.byTile).filter(
      ({ city, tile }) => ownCities.has(city) || (seen.has(city) && visible(tile)),
    );
    const districtType = (type: string) => baseDistrictType(rules, type);
    const sites = districts.filter(
      (district) =>
        districtType(district.type) === 'dist.holy_site' && districtActive(state, rules, district),
    );
    const ownSites = sites.filter(({ city }) => ownCities.has(city));
    const known = state.tech.civs[civ]?.known ?? [];
    const scripture = new Map(
      religions.map(({ id, founder, beliefs }) => {
        let total = 0;
        if (state.civs[founder]?.alive)
          for (const belief of beliefs) {
            const effects = rules.records[belief]?.effects as
              | readonly {
                  kind: string;
                  params: { pct?: number; from?: string };
                  when: readonly { kind: string; params: { tech?: string } }[];
                }[]
              | undefined;
            for (const { kind, params, when } of effects ?? [])
              if (
                kind === 'religionPressure.pct' &&
                params.from === 'religionCities' &&
                when.every(
                  ({ kind, params }) =>
                    founder === civ &&
                    kind === 'owner.knowsTech' &&
                    known.some((tech) => tech === params.tech),
                )
              )
                total += params.pct ?? 0;
          }
        return [id, total] as const;
      }),
    );
    const policy = (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).reduce(
      (total, { effect: { kind, params, scope } }) =>
        kind === 'religionPressure.pct' &&
        scope === 'civ' &&
        params.from === 'ownStateReligionCities' &&
        typeof params.pct === 'number'
          ? total + params.pct
          : total,
      0,
    );
    const world: PressureWorld = {
      cities: seenCities.map(({ id, tile, population }) => ({
        id,
        tile,
        population,
        holySite: sites.some(({ city }) => city === id),
        holyCity: holyCities.get(id) ?? null,
        pressure: state.religion.cities[id]?.pressure ?? {
          none: rules.constants.REL!.NEW_CITY_PRESSURE_PER_POP! * population,
        },
        majority: state.religion.cities[id]?.majority ?? null,
      })),
      routes: Object.values(state.trade.routes).filter(
        ({ owner, origin, destination }) =>
          owner === civ && seen.has(origin) && seen.has(destination),
      ),
      distance,
      percent: ({ id }, religion) =>
        (scripture.get(religion) ?? 0) +
        (ownCities.has(id) && (religion === founded || !scripture.has(religion)) ? policy : 0),
    };
    const range = rules.constants.REL!.PRESSURE_RANGE!;
    const nearby = world.cities.filter(
      ({ id, tile }) =>
        !ownCities.has(id) && cities.some((city) => distance(tile, city.tile) <= range),
    );
    const queuedSettlers = cities
      .flatMap(({ queue }) => queue)
      .filter((item) => item.kind === 'unit' && item.id === 'unit.settler').length;
    const education = new Set(['dist.campus', 'dist.theater_square']);
    const buildingCount = (type: string) =>
      ownSites.filter(({ buildings }) =>
        buildings.some(({ id, pillaged }) => id === type && !pillaged),
      ).length;
    return chooseAIReligion(rules, choices, world, ownCities, {
      plannedCities: (memory?.settleTargets ?? []).slice(0, queuedSettlers),
      shrines: buildingCount('bld.shrine'),
      temples: buildingCount('bld.temple'),
      educationCities: cities.filter(
        ({ id }) =>
          districts.some(({ city, type }) => city === id && education.has(districtType(type))) ||
          Object.values(memory?.cityPlans[id] ?? {}).some((type) =>
            education.has(districtType(type)),
          ),
      ).length,
      foreignReligionNearby: nearby.some(
        ({ majority }) => majority !== null && majority !== founded,
      ),
      neighbourFollows:
        founded !== undefined && nearby.some(({ majority }) => majority === founded),
      recentReligiousFaith: 0,
      aggression: (memory?.numbers['pers.aggression'] ?? 100) / 100,
      focusYield: memory?.focus === 'domination' ? 'production' : (memory?.focus ?? null),
    });
  }
  return {
    major: own?.kind === 'major',
    religionWeight,
    wonderRaceWarnings: () =>
      state.log.entries.flatMap((event) =>
        event.type === 'WonderRaceWarning' &&
        event.civ === civ &&
        event.turn === state.meta.turn - 1 &&
        event.seenBy.includes(civ)
          ? [{ wonder: event.wonder, turnsLeft: event.turnsLeft }]
          : [],
      ),
    capital: own?.capital,
    turn: state.meta.turn,
    memory,
    research: state.tech.civs[civ]?.queue ?? [],
    cities,
    loyaltyWarnings: () => {
      const warnings = new Set<number>();
      for (let i = state.log.entries.length - 1; i >= 0; i--) {
        const event = state.log.entries[i]!;
        if (event.turn < state.meta.turn - 1) break;
        if (
          event.turn === state.meta.turn - 1 &&
          event.type === 'LoyaltyWarning' &&
          event.seenBy.includes(civ) &&
          state.cities[event.city]?.owner === civ
        )
          warnings.add(event.city);
      }
      return warnings;
    },
    strategy: () => strategyView(state, ctx, civ, cities, visible, distance, landing),
    diplomacy: () => {
      const { rules } = ctx;
      const dip = rules.constants.DIP!;
      const ai = rules.constants.AI!;
      const world = rules.constants.AIWORLD!;
      const ownPower = militaryPower(state, rules, civ);
      const luxuries = (rules.order.res ?? []).filter(
        (id): id is ResourceId => rules.records[id]?.class === 'luxury',
      );
      const copies = availableCopies(state, ctx, civ);
      const techs = state.tech.civs[civ]?.known ?? [];
      const needed = (rules.order.res ?? []).filter(
        (id): id is ResourceId =>
          rules.records[id]?.class === 'strategic' &&
          !hasFreeResourceSlot(state, ctx, civ, id as ResourceId) &&
          (rules.order.unit ?? []).some((type) => {
            const row = rules.records[type];
            return (
              row?.resource === id &&
              ['uclass.melee', 'uclass.anti_cavalry'].includes(String(row.class)) &&
              (row.civ == null || row.civ === own?.civType) &&
              (row.tech == null || techs.some((tech) => tech === row.tech))
            );
          }),
      );
      return {
        dip,
        world,
        luxuries,
        copies,
        needed,
        shortAmenities: cities.some((city) => amenitySurplus(state, ctx, city) < 0),
        gold: own?.gold ?? 0,
        reserve:
          10 * (ai.GOLD_RESERVE_BASE! + ai.GOLD_RESERVE_PER_ERA! * districtEra(state, rules, civ)),
        gift:
          10 *
          world.GIFT_INCOME_MULT! *
          Math.max(
            dip.INCOME_SCALE_MIN!,
            Math.min(dip.INCOME_SCALE_MAX!, Math.floor(goldBalance(state, ctx, civ).total / 10)),
          ),
        partners: state.civs
          .filter(
            ({ id, alive, kind }) =>
              id !== civ &&
              alive &&
              kind === 'major' &&
              isMet(state, civ, id) &&
              !atWar(state, civ, id),
          )
          .map(({ id, isHuman }) => ({
            id,
            isHuman,
            attitude: attitude(state, rules, civ, id, ctx.options)?.total ?? 0,
            denounced: denouncedEither(state, rules, civ, id),
            demandPower:
              ownPower * 100 >= dip.DEMAND_MIN_RATIO_PCT! * militaryPower(state, rules, id),
            items: () => tradableItems(state, ctx, civ, id),
          })),
        accepts: (command: Extract<Command, { type: 'Propose' }>, human: boolean) => {
          if (!validateCommand(state, command, ctx).ok) return false;
          const { to, terms } = command;
          if (!human) return wouldAccept(state, ctx, civ, to, terms).accept;
          if (terms.kind !== 'deal') return true;
          const { receive, give } = dealValue(state, ctx, to, civ, terms);
          return receive >= give;
        },
        missing: (to: number, resource: ResourceId) =>
          dealValue(state, ctx, civ, to, {
            kind: 'deal',
            give: [{ kind: 'resource', resource }],
            take: [],
          }).receive > 0,
        refusedDemands: () => {
          const mine = state.log.entries.filter(
            (event) =>
              (event.type === 'ProposalMade' || event.type === 'ProposalAnswered') &&
              event.from === civ,
          );
          const demands = new Set(
            mine.flatMap((event) =>
              event.type === 'ProposalMade' && event.terms.kind === 'demand'
                ? [event.proposal]
                : [],
            ),
          );
          return mine.flatMap((event) =>
            event.type === 'ProposalAnswered' && !event.accepted && demands.has(event.proposal)
              ? [{ target: event.to, until: event.turn + dip.DEMAND_COOLDOWN! }]
              : [],
          );
        },
      };
    },
    keepsPromises: (command: Command) => !promiseBreaks(state, ctx.rules, command).length,
    allowsSettlement: (tile: number) =>
      !state.civs.some(
        ({ id, kind }) =>
          id !== civ &&
          kind === 'major' &&
          viewOf(state, id, civ)?.promises.some(
            ({ kind, state }) => kind === 'promise.no_settling' && state === 'active',
          ) &&
          tiles.some(
            (cell, at) =>
              (visible(at)
                ? cell.city !== null && state.cities[cell.city]?.tile === at && cell.owner === id
                : own?.seen[at]?.cityPopulation != null && own.seen[at]?.owner === id) &&
              distance(tile, at) <= ctx.rules.constants.DIP!.SETTLE_NEAR_RANGE!,
          ),
      ),
    treatyPlanning: () => {
      const { rules } = ctx;
      const weariness = {
        ...state,
        civs: state.civs.map((seat) => (seat.id === civ ? { ...seat, warWeariness: 0 } : seat)),
      };
      return {
        tuning: rules.constants.AIWORLD!,
        wearinessCost: () =>
          cities.reduce(
            (sum, city) =>
              sum + amenitySurplus(weariness, ctx, city) - amenitySurplus(state, ctx, city),
            0,
          ),
        directWars: Object.entries(state.cityStates.states)
          .filter(([, record]) => record.directWars.includes(civ))
          .map(([id]) => Number(id)),
        record: (id: number) => treaties(state, civ, id),
        untrustworthy: (id: number) => isUntrustworthy(state, civ, id),
        war: (id: number) => warRecord(state, civ, id),
        score: (id: number) => warScore(state, rules, civ, id),
        peace: (id: number, mode: 'give' | 'want') => peaceSuggest(state, ctx, civ, id, mode),
        accepts: (command: Extract<Command, { type: 'Propose' }>) =>
          validateCommand(state, command, ctx).ok &&
          (state.civs[command.to]?.isHuman ||
            ((command.terms.kind !== 'jointWar' ||
              !promiseBreaks(state, rules, {
                type: 'DeclareWar',
                civ: command.to,
                target: command.terms.target,
              }).length) &&
              wouldAccept(state, ctx, civ, command.to, command.terms).accept)),
        awaitingJointWar: (target: number) =>
          Object.values(state.diplomacy.proposals).some(
            ({ from, terms }) =>
              from === civ && terms.kind === 'jointWar' && terms.target === target,
          ),
        borders: (a: number, b: number) =>
          tiles.some(
            (_, tile) =>
              known(tile)?.owner === a &&
              neighbours(state, tile).some((next) => known(next)?.owner === b),
          ),
        denialCity: (id: number) => {
          const knownCities = Object.values(state.cities).filter(
            (city) => city.owner === id && visible(city.tile),
          );
          const warned = (kind: string) =>
            state.victory.warnings.some((key) => key.startsWith(`${id}:${kind}:`));
          if (warned('culture'))
            return knownCities.find(
              ({ queue: [item] }) => item?.kind === 'project' && item.id === 'proj.utopia',
            )?.id;
          if (
            state.meta.setup.victories.domination &&
            (warned('domination') || (!warned('science') && state.meta.setup.players.length >= 4))
          ) {
            const capital = knownCities
              .filter(
                (city) =>
                  city.founder !== id && state.civs[city.founder]?.originalCapital === city.id,
              )
              .sort((a, b) => b.acquired.turn - a.acquired.turn || a.id - b.id)[0]?.id;
            if (capital !== undefined) return capital;
          }
          const components = Object.values(state.victory.spaceComponents[id] ?? {});
          const count = (city: number) => components.filter((site) => site === city).length;
          return knownCities
            .filter(({ id }) => count(id) > 0)
            .sort((a, b) => count(b.id) - count(a.id) || a.id - b.id)[0]?.id;
        },
      };
    },
    landing,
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
      canObserveFrom,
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
      knownCamps: () =>
        tiles.flatMap((_, tile) => {
          if (!visible(tile)) return own?.seen[tile]?.camp ? [{ tile, guard: undefined }] : [];
          const camp = state.world.camps[tile];
          return camp
            ? [{ tile, guard: camp.guard == null ? undefined : state.units[camp.guard] }]
            : [];
        }),
      hostile,
      metHostile,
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
      plans: memory?.cityPlans ?? {},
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
      trade: (unit: number) => tradeView(state, civ, unit, ctx, memory?.plannedWar),
      landMilitary,
      militaryTarget,
    },
    settlers: Object.values(state.units).filter(
      ({ owner, type }) => owner === civ && type === 'unit.settler',
    ),
    explored,
    dangerTo,
    naval: {
      safeWaterEnd: (unit: GameState['units'][number], tile: number) =>
        unitSlot(ctx.rules, unit.type) === 'ship' ||
        !isWater(state, tile) ||
        dangerTo(unit, tile) === 0 ||
        ownUnits().some(
          (other) => other.tile === tile && unitSlot(ctx.rules, other.type) === 'ship',
        ),
      mapType: state.meta.setup.mapType,
      coastal: cities.filter(({ tile }) =>
        isCoastal(state, tile, (at) => (explored(at) ? tiles[at] : undefined)),
      ),
      escortTiles: () => [
        ...Object.values(state.districts.byTile).flatMap(({ tile, city, complete, type }) =>
          complete &&
          state.cities[city]?.owner === civ &&
          (ctx.rules.records[type]?.flags as Record<string, boolean> | undefined)?.spawnsNaval
            ? [tile]
            : [],
        ),
        ...Object.values(state.trade.routes).flatMap(({ owner, path }) =>
          owner === civ ? path.filter((at) => isWater(state, at)) : [],
        ),
      ],
      barbarian: (unit: GameState['units'][number]) => state.civs[unit.owner]?.kind === 'barbarian',
      overseas: () =>
        memory?.operation?.kind === 'landing' ||
        (memory?.warTarget != null &&
          Object.entries(own?.seen ?? {}).some(
            ([at, seen]) =>
              seen.owner === memory.warTarget &&
              seen.cityPopulation !== null &&
              cities.every(({ tile }) => tiles[tile]!.landmass !== tiles[Number(at)]!.landmass) &&
              !!landing(Number(at)),
          )),
      protectedQueue: (city: GameState['cities'][number], pct: number) => {
        const item = city.queue[0];
        if (item?.kind === 'district') {
          const site = state.districts.byTile[item.tile];
          return !!site && site.progress * 100 >= site.cost * pct;
        }
        if (item?.kind !== 'wonder') return false;
        const site = state.wonders.sites[item.tile];
        return !!site && site.progress * 100 >= Number(ctx.rules.records[item.id]?.cost) * pct;
      },
    },
    legal,
    greatPeople: () => {
      const { rules } = ctx;
      const ai = rules.constants.AI!;
      const research = state.tech.civs[civ];
      const targets = (person: Extract<Command, { type: 'RecruitGreatPerson' }>['person']) =>
        cities.filter((city) => meetsSite(state, rules, city, person));
      const cityTiles = new Map<number, number[]>();
      for (const [tile, { city }] of tiles.entries()) {
        if (city == null || state.cities[city]?.owner !== civ) continue;
        const list = cityTiles.get(city) ?? [];
        list.push(tile);
        cityTiles.set(city, list);
      }
      const eureka = (tech: Parameters<typeof researchCost>[3]) =>
        research && hasEureka(tech) && !research.known.includes(tech) && !(tech in research.boosted)
          ? ((researchCost(state, rules, civ, tech) ?? 0) *
              (rules.constants.TECH?.EUREKA_PERCENT ?? 30)) /
            500
          : 0;
      const loyalty = cities.flatMap((city) => {
        const record = loyaltyOf(state, ctx, city.id);
        return record ? [{ city, ...record }] : [];
      });
      const wonders = Object.entries(state.wonders.sites).flatMap(([tile, site]) => {
        if (state.cities[site.city]?.owner !== civ) return [];
        const row = rules.records[site.wonder]!;
        return [
          {
            city: site.city,
            tile: Number(tile),
            era: row.era,
            cost: Number(row.cost),
            remaining: Math.max(0, Number(row.cost) - site.progress),
          },
        ];
      });
      const units = ownUnits();
      return {
        rules,
        focus: memory?.focus,
        faith: own?.faith ?? 0,
        reserve:
          10 * (ai.GOLD_RESERVE_BASE! + ai.GOLD_RESERVE_PER_ERA! * districtEra(state, rules, civ)),
        offers: () => greatPeopleDashboard(state, ctx, civ).rows,
        targets,
        cityTiles,
        cityAt: (tile: number) => cities.find(({ id }) => id === tiles[tile]?.city),
        hasCoastalCity: cities.some(({ tile }) =>
          isCoastal(state, tile, (adjacent) => (explored(adjacent) ? tiles[adjacent] : undefined)),
        ),
        eureka,
        eurekaPool: (eras: readonly string[]) =>
          eurekaPool(state, rules, civ, (era) => eras.includes(era)).map(({ id }) => eureka(id)),
        loyalty,
        wonders,
        cities,
        capital: own?.capital,
        researched: research?.known ?? [],
        yieldWeight: (yieldId: string) =>
          (rules.constants.AIPLANNING?.[
            `${(memory?.focus ?? 'balanced').toUpperCase()}_W_${yieldId.toUpperCase()}`
          ] ??
            ai[`BALANCED_W_${yieldId.toUpperCase()}`] ??
            0) / 100,
        scienceGrant: (city: GameState['cities'][number], params: Record<string, unknown>) => {
          if (!research) return 0;
          const era = Number(rules.records[civEra(state, ctx, civ)]?.eraIndex);
          const costs = (rules.order.tech ?? []).flatMap((id) => {
            const row = techRow(rules, id as Parameters<typeof researchCost>[3]);
            return row &&
              !research.known.includes(row.id) &&
              Number(rules.records[row.era]?.eraIndex) >= era
              ? [row.cost]
              : [];
          });
          const campus = Object.values(state.districts.byTile).find(
            (site) =>
              site.city === city.id &&
              site.complete &&
              baseDistrictType(rules, site.type) === 'dist.campus',
          );
          const mountains = campus
            ? neighbours(state, campus.tile).filter(
                (tile) => known(tile) && tiles[tile]?.relief === 'mountain',
              ).length
            : 0;
          const wonders = tiles.filter(
            (tile, index) =>
              distance(city.tile, index) <= 3 && explored(index) && tile.naturalWonder,
          ).length;
          const base = costs.length
            ? Math.min(...costs)
            : futureTechCost(rules, research.futureTechs);
          const pct =
            Number(params.pct ?? 0) +
            mountains * Number(params.perMountain ?? 0) +
            wonders * Number(params.perNaturalWonder ?? 0);
          return Math.floor((base * pct) / 100) / 5;
        },
        units,
        militaryTarget: militaryTarget(),
        people: units.flatMap((unit) => {
          const person = state.greatPeople.units[unit.id]?.person;
          return person ? [{ unit, person }] : [];
        }),
        hasBuilding: (city: number, building: string) =>
          Object.values(state.districts.byTile).some(
            (site) =>
              site.city === city &&
              districtActive(state, rules, site) &&
              site.buildings.some(
                ({ id, pillaged }) =>
                  !pillaged && (id === building || rules.records[id]?.replaces === building),
              ),
          ),
        operation: memory?.operation,
        distance,
        enemies: Object.values(state.units).filter(
          ({ owner, tile }) => hostile(owner) && visible(tile),
        ),
        reachable: (unit: GameState['units'][number]) =>
          reachablePaths(
            state,
            ctx,
            unit.id,
            (tile) => !!known(tile) && dangerTo(unit, tile) === 0,
          ),
        route: (
          unit: GameState['units'][number],
          goals: readonly number[],
          requireMovesAtDestination = false,
        ) =>
          referenceUnitRoute(state, ctx, civ, unit.type, unit.tile, goals, {
            unitId: unit.id,
            maxTurns: tiles.length,
            canEnter: (tile) => !!known(tile) && dangerTo(unit, tile) === 0,
            requireMovesAtDestination,
          }),
      };
    },
    religionChoice,
    religionPlanning: () => {
      const { rules } = ctx;
      const religion = stateReligion(state, civ);
      const holyCity = foundedReligion(state, civ)?.holyCity;
      const turn = state.meta.turn;
      const withoutUnit = (unit: number | undefined) => {
        if (unit === undefined || state.units[unit]?.owner !== civ) return state;
        const units = { ...state.units };
        delete units[unit];
        return { ...state, units };
      };
      const protectedPartner = (id: number) => {
        if (id === civ || state.civs[id]?.kind !== 'major') return false;
        const band = attitude(state, rules, civ, id, ctx.options)?.band;
        return (
          band === 'friendly' ||
          band === 'close' ||
          !!treaties(state, civ, id).alliance ||
          !!viewOf(state, id, civ)?.promises.some(
            ({ kind, state, until }) =>
              kind === 'promise.stop_converting' && state === 'active' && until > turn,
          )
        );
      };
      const sites = Object.values(state.cities).flatMap((city) => {
        if (city.owner !== civ && !visible(city.tile)) return [];
        const record = state.religion.cities[city.id];
        if (!record) return [];
        return [
          {
            id: city.id,
            tile: city.tile,
            internal: city.owner === civ,
            majority: record.majority,
            immune: (record.immuneUntil ?? 0) > state.meta.turn && city.owner !== civ,
            allowed: !protectedPartner(city.owner),
            flips: (faith: NonNullable<typeof religion>, strength?: number) =>
              spreadPreview(rules, city, record.pressure, faith, strength) === faith,
          },
        ];
      });
      return {
        religion,
        distance,
        sites,
        faith: own?.faith ?? 0,
        missionaries: ownUnits().flatMap((unit) => {
          const carried = state.religion.missionaries[unit.id];
          return carried ? [{ unit, ...carried }] : [];
        }),
        visibleWithout: (unit: number) => computeVisible(withoutUnit(unit), ctx, civ),
        replacementPurchases: (unit: number) => {
          if (state.units[unit]?.owner !== civ) return [];
          const replacement = withoutUnit(unit);
          return cities.flatMap(({ id: city }) => {
            const command = {
              type: 'PurchaseItem',
              civ,
              city,
              currency: 'faith',
              item: { kind: 'unit', id: 'unit.missionary' },
            } as const;
            const gate = validateCommand(state, command, ctx);
            return !gate.ok &&
              gate.reason === 'ERR_REL_MISSIONARY_CAP' &&
              validateCommand(replacement, command, ctx).ok
              ? [command]
              : [];
          });
        },
        inquisition: cities.flatMap((city) => {
          if (city.id !== own?.capital && city.id !== holyCity) return [];
          const record = state.religion.cities[city.id];
          if (!record) return [];
          const foreign = Object.entries(record.followers).reduce(
            (count, [id, followers]) =>
              id === 'none' || id === religion ? count : count + followers,
            0,
          );
          const adjacent = Object.values(state.units).some(
            ({ owner, tile, type }) =>
              owner !== civ &&
              type === 'unit.missionary' &&
              visible(tile) &&
              distance(city.tile, tile) <= 1,
          );
          return foreign * 100 >
            rules.constants.AIWORLD!.INQUISITION_FOREIGN_PCT! * city.population || adjacent
            ? [{ city: city.id, price: religiousPrice(state, ctx, city, 'inquisition') }]
            : [];
        }),
        price: ({ city, item }: Extract<Command, { type: 'PurchaseItem' }>) =>
          item.kind === 'unit' || item.kind === 'building'
            ? faithPrice(state, ctx, state.cities[city]!, item)
            : Infinity,
        jesuitBuilding: (city: number, district: unknown) => {
          if (typeof district !== 'string') return false;
          const type = baseDistrictType(rules, district);
          const majority = state.religion.cities[city]?.majority;
          return (
            state.cities[city]?.owner === civ &&
            !!majority &&
            (type === 'dist.campus' || type === 'dist.theater_square') &&
            !!state.religion.religions[majority]?.beliefs.includes('bel.jesuit_education')
          );
        },
        prophetPrice: (person: Extract<Command, { type: 'PatronizeGreatPerson' }>['person']) =>
          patronagePrice(state, ctx, civ, person, 'faith'),
        missionarySpawn: (id: number, removed?: number) => {
          const city = state.cities[id];
          if (city?.owner !== civ) return undefined;
          const projected = withoutUnit(removed);
          return unitSpawnTile(
            {
              ...projected,
              units: Object.fromEntries(
                Object.entries(projected.units).filter(
                  ([, unit]) => unit.owner === civ || visible(unit.tile),
                ),
              ),
              map: {
                ...state.map,
                tiles: tiles.map((tile, at) =>
                  visible(at) ? tile : { ...tile, relief: 'mountain' },
                ),
              },
            },
            rules,
            city,
            'unit.missionary',
          );
        },
        route: (from: number, target: number, unitId?: number, removed?: number) => {
          const route = referenceUnitRoute(
            withoutUnit(removed),
            ctx,
            civ,
            'unit.missionary',
            from,
            [target, ...neighbours(state, target)],
            {
              maxTurns: tiles.length,
              canEnter: explored,
              requireMovesAtDestination: true,
              ...(unitId === undefined ? {} : { unitId }),
            },
          );
          if (!route) return null;
          let tile = from;
          let leg = 0;
          let stops = 0;
          for (let turn = 1; turn < route.turns; turn++) {
            while (route.path[leg]?.turn === turn) tile = route.path[leg++]!.tile;
            if (missionaryAttrition(state, civ, known(tile)?.owner ?? null)) stops++;
          }
          return { ...route, attrition: stops * rules.constants.REL!.MISSIONARY_ATTRITION_PCT! };
        },
      };
    },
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
        ctx.rules,
        ctx.rules.order.reward ?? [],
        religionWeight,
        landMilitary().length > militaryTarget(),
      );
    },
    visible,
    scoutScore,
    cityStateTactics: () => {
      const axial = (tile: number) => toAxial(tileOffset(tile, width));
      const border = tiles.flatMap(({ owner }, tile) => (owner === civ ? [axial(tile)] : []));
      const distance = (tile: number) =>
        Math.min(...border.map((owned) => hexDistance(owned, axial(tile))));
      const leash = ctx.rules.constants.CS!.CS_LEASH!;
      const enemies = Object.values(state.units).filter(
        ({ owner, tile }) =>
          owner !== civ && visible(tile) && atWar(state, civ, owner) && distance(tile) <= leash,
      );
      return {
        distance,
        leash,
        enemies,
        units: ownUnits(),
        ranged: (id: string) =>
          ['uclass.ranged', 'uclass.siege', 'uclass.naval_ranged'].includes(
            String(ctx.rules.records[id]?.class),
          ),
        predict: (command: Parameters<typeof predict>[2]) => predict(state, ctx, command),
        defender: (tile: number) => {
          const city = state.cities[tiles[tile]?.city ?? -1];
          const district = state.districts.byTile[tile];
          if (
            city?.tile === tile ||
            (district?.type === 'dist.encampment' &&
              district.complete &&
              !district.pillaged &&
              district.hp > 0)
          )
            return undefined;
          return unitDefender(state, ctx.rules, tile, civ);
        },
        reachable: (unit: number) => reachablePaths(state, ctx, unit, visible),
        hexDistance: (a: number, b: number) => hexDistance(axial(a), axial(b)),
      };
    },
    cityStateDiplomacy: () => {
      const { rules } = ctx;
      const trade = rules.constants.TRADE;
      const movementTurns = (path: readonly number[]) => {
        const budget = trade?.TRADER_SHUTTLE_POINTS ?? 4;
        let turns = 0;
        let remaining = 0;
        for (const tile of path.slice(1)) {
          if (!known(tile)) return Infinity;
          const step = isWater(state, tile)
            ? (trade?.ROUTE_WATER_STEP ?? 1)
            : (trade?.ROUTE_LAND_STEP ?? 2);
          if (step > budget) return Infinity;
          if (step > remaining) {
            turns++;
            remaining = budget;
          }
          remaining -= step;
        }
        return turns;
      };
      const capital = cities.find(({ id }) => id === own?.capital)?.tile;
      const distance = (a: number, b: number) =>
        hexDistance(toAxial(tileOffset(a, width)), toAxial(tileOffset(b, width)));
      const knownCities = tiles.flatMap((_, tile) => {
        const cell = known(tile);
        if (cell?.owner == null) return [];
        const city = visible(tile) && cell.city !== null ? state.cities[cell.city] : undefined;
        const seen = !visible(tile) ? own?.seen[tile] : undefined;
        return city?.tile === tile || seen?.cityPopulation != null
          ? [
              {
                tile,
                owner: cell.owner,
                capital: city ? state.civs[cell.owner]?.capital === city.id : seen?.cityCapital,
              },
            ]
          : [];
      });
      const candidates = Object.entries(state.cityStates.states).flatMap(([key, record]) => {
        const id = Number(key);
        if (!state.civs[id]?.alive || !isMet(state, civ, id)) return [];
        const count = record.envoys[civ] ?? 0;
        const suzerain = suzerainOf(state, id);
        const margin = suzerainMargin(state, rules, id, civ);
        const tile = knownCities.find(({ owner }) => owner === id)?.tile;
        const far =
          tile !== undefined &&
          capital !== undefined &&
          knownCities.some(
            (other) =>
              other.capital &&
              other.owner !== civ &&
              state.civs[other.owner]?.kind === 'major' &&
              distance(tile, other.tile) < distance(tile, capital),
          );
        const targetNearby =
          tile !== undefined &&
          knownCities.some(
            (other) =>
              state.civs[other.owner]?.kind === 'major' &&
              (atWar(state, civ, other.owner) ||
                (memory?.posture === 'buildup' && memory.warTarget === other.owner)) &&
              distance(tile, other.tile) <= rules.constants.AIWORLD!.LEVY_RANGE!,
          );
        const quest = record.quests[civ];
        const routeQuest =
          quest?.kind === 'quest.trade_route' &&
          ownUnits().some((unit) => {
            if (unit.type !== 'unit.trader') return false;
            const trader = tradeView(state, civ, unit.id, ctx);
            const wait = Math.max(0, (trader.route?.lockedUntil ?? trader.turn) - trader.turn);
            const expiry = quest.issued + rules.constants.CS!.CS_QUEST_MAX_TURNS!;
            return trader
              .options()
              .some(
                (route) =>
                  !route.active &&
                  trader.turn + wait < expiry &&
                  route.destination === record.city &&
                  wait + movementTurns(route.path) < rules.constants.AI!.QUEST_MAX_TURNS!,
              );
          });
        return [
          {
            id,
            count,
            suzerain,
            margin: margin.margin,
            far,
            targetNearby,
            routeQuest,
            registryOrder: rules.order.cs?.indexOf(record.type) ?? -1,
            type: rules.records[record.type]?.type,
          },
        ];
      });
      const ai = rules.constants.AI!;
      return {
        candidates,
        unspent: state.cityStates.influence[civ]?.unspent ?? 0,
        keep: rules.aiProfiles?.difficulties[state.meta.setup.difficulty]?.aiEnvoyKeep,
        gold: own?.gold ?? 0,
        reserve:
          10 * (ai.GOLD_RESERVE_BASE! + ai.GOLD_RESERVE_PER_ERA! * districtEra(state, rules, civ)),
        levyCost: (id: number) => levyPrice(state, ctx, id).total,
        tuning: rules.constants.AIWORLD!,
        tierTwo: rules.constants.CS!.CS_TIER_TWO_ENVOYS!,
        tierThree: rules.constants.CS!.CS_TIER_THREE_ENVOYS!,
        questBonus: ai.QUEST_BONUS!,
        focus: memory?.focus,
      };
    },
    freeCityStrikes: () =>
      own?.kind === 'freeCities'
        ? legal()
            .flatMap((command) => {
              if (command.type !== 'CityStrike') return [];
              const defender = unitDefender(state, ctx.rules, command.target, civ);
              return defender ? [{ command, hp: defender.hp, id: defender.id }] : [];
            })
            .sort((a, b) => a.command.city - b.command.city || a.hp - b.hp || a.id - b.id)
        : [],
    raids:
      own?.kind === 'barbarian'
        ? {
            width,
            constants: ctx.rules.constants.AI,
            tuning: ctx.rules.constants.AIWORLD,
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
            canRaid: (index: number) => {
              if (!visible(index)) return false;
              const tile = tiles[index];
              if (tile?.owner == null || tile.owner === civ || isWater(state, index)) return false;
              const district = state.districts.byTile[index];
              return (
                (!!tile.improvement && !tile.pillaged && isWorkable(state, index)) ||
                (district?.complete &&
                  district.type !== 'dist.city_center' &&
                  district.type !== 'dist.encampment' &&
                  (!district.pillaged || district.buildings.some(({ pillaged }) => !pillaged)))
              );
            },
            homeRoute: (
              unit: GameState['units'][number],
              goals: number[],
              canEndTurnAt?: (tile: number) => boolean,
            ) =>
              referenceUnitRoute(state, ctx, civ, unit.type, unit.tile, goals, {
                maxTurns: tiles.length,
                landOnly: ctx.rules.records[unit.type]?.domain !== 'naval',
                unitId: unit.id,
                ...(canEndTurnAt ? { canEndTurnAt } : {}),
              }),
            type: (type: string) => ctx.rules.records[type],
            reachable: (id: number) => reachablePaths(state, ctx, id, visible),
            predict: (command: Parameters<typeof predict>[2]) => predict(state, ctx, command),
          }
        : null,
  };
}

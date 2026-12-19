import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  adjacency,
  amenitySurplus,
  aqueductHousing,
  areaBuildingEffects,
  buildingTarget,
  buildValue,
  cityHousing,
  cityYields,
  districtCost,
  districtEra,
  districtPlacement,
  foundedReligion,
  goldBalance,
  goldPrice,
  growthState,
  isExplored,
  itemProduction,
  legalCommands,
  productionRemaining,
  projectActive,
  specialistOptions,
  tilePrice,
  unitSlot,
  validateCommand,
  waterHousing,
  wonderTurns,
} from '#rules/api.ts';
import type { AssumedSite, Command, DistrictTypeId, GameState, createContext } from '#rules/api.ts';
import { baseDistrictType } from '#rules/districts/selectors.ts';
import { hasFreeResourceSlot, requiredResource } from '#rules/units/selectors.ts';
import { cityPlanWeight } from './cityPlan.ts';
import type { AIDebugInfo } from './debug.ts';
import { productionValue } from './productionValue.ts';
import { aiView } from './view.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type City = GameState['cities'][number];
type Memory = GameState['ai'][number];
type Queue = Extract<Command, { type: 'SetQueue' }>;
type Building = Extract<Queue['items'][number], { kind: 'building' }>['id'];
type CivicEffect = {
  kind: string;
  scope: string;
  when: unknown[];
  params: { amount?: number; yield?: string };
};

export function purchaseBudget(rules: Ruleset, attempt: (command: Command) => boolean) {
  let remaining = rules.constants.AI!.AI_PURCHASES_PER_TURN!;
  const purchase = (
    command: Extract<
      Command,
      {
        type:
          'UpgradeUnit' | 'PurchaseTile' | 'PurchaseItem' | 'LevyMilitary' | 'PatronizeGreatPerson';
      }
    >,
  ) => {
    if (remaining <= 0 || !attempt(command)) return false;
    remaining--;
    return true;
  };
  return Object.assign(purchase, { available: () => remaining > 0 });
}

export function manageCity(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  focus: Memory['focus'],
  attempt: (command: Command) => boolean,
) {
  const civ = city.owner;
  const growth = growthState(state, ctx, city);
  const queue = city.queue[0];
  const victory = queue?.kind === 'project' && ctx.rules.records[queue.id]?.kind === 'victory';
  const next =
    cityYields(state, ctx, city).food.total < 0
      ? 'food'
      : growth !== 'growing' || victory
        ? 'production'
        : 'balanced';
  if (city.focus !== next) attempt({ type: 'SetCityFocus', civ, city: city.id, focus: next });

  const target =
    focus === 'science' ? 'dist.campus' : focus === 'culture' ? 'dist.theater_square' : null;
  const desired = new Map(
    growth === 'stopped' && !victory && target
      ? specialistOptions(state, ctx, city)
          .filter(
            ({ tile }) =>
              baseDistrictType(ctx.rules, state.districts.byTile[tile]!.type) === target,
          )
          .map(({ tile, slots }) => [tile, slots])
      : [],
  );
  for (const district of city.specialistLocks)
    if (!desired.has(district) || city.specialists[district] !== desired.get(district))
      attempt({ type: 'SetSpecialists', civ, city: city.id, district, count: -1 });
  for (const [district, count] of desired)
    if (!city.specialistLocks.includes(district) || city.specialists[district] !== count)
      attempt({ type: 'SetSpecialists', civ, city: city.id, district, count });
}

function buildingUtility(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  id: Building,
  buildingYieldValue?: (kind: string) => number,
  amenityOnlyFor?: number,
) {
  const { AI } = ctx.rules.constants;
  const row = ctx.rules.records[id];
  const effects = row?.effects as CivicEffect[] | undefined;
  let housing = 0;
  let amenities = 0;
  let yieldValue = 0;
  for (const {
    kind,
    scope,
    when,
    params: { amount = 0, yield: yieldKind },
  } of effects ?? []) {
    if (scope !== 'thisCity' || when.length) continue;
    if (kind === 'housing.flat') housing += amount;
    if (kind === 'amenity.flat') amenities += amount;
    if (kind === 'yield.flat' && yieldKind)
      yieldValue += amount * (buildingYieldValue?.(yieldKind) ?? 0);
  }
  const aoe = row?.aoe as { range: number; effects: CivicEffect[] } | null | undefined;
  const tile = aoe && buildingTarget(state, ctx.rules, city, id);
  const needed = (recipient: City) =>
    amenityOnlyFor === undefined || amenityOnlyFor === recipient.id
      ? Math.max(0, -amenitySurplus(state, ctx, recipient))
      : 0;
  let neededAmenities = Math.min(amenities, needed(city));
  if (aoe && tile != null) {
    let regionalAmenities = 0;
    let regionalYieldValue = 0;
    for (const {
      kind,
      scope,
      when,
      params: { amount = 0, yield: yieldKind },
    } of aoe.effects) {
      if (scope !== 'citiesInRange' || when.length) continue;
      if (kind === 'amenity.flat') regionalAmenities += amount;
      if (kind === 'yield.flat' && yieldKind)
        regionalYieldValue += amount * (buildingYieldValue?.(yieldKind) ?? 0);
    }
    const at = (index: number) => toAxial(tileOffset(index, state.map.width));
    const planned = Object.values(state.cities).flatMap((other) => {
      if (
        other.owner !== city.owner ||
        other.id === city.id ||
        !(
          other.queue.some((item) => item.kind === 'building' && item.id === id) ||
          (other.progress[`building:${id}`] ?? 0) > 0
        )
      )
        return [];
      const target = buildingTarget(state, ctx.rules, other, id);
      return target === undefined ? [] : [at(target)];
    });
    for (const recipient of Object.values(state.cities)) {
      if (
        recipient.owner !== city.owner ||
        hexDistance(at(tile), at(recipient.tile)) > aoe.range ||
        planned.some((source) => hexDistance(source, at(recipient.tile)) <= aoe.range) ||
        areaBuildingEffects(state, ctx.rules, recipient).some((effect) => effect.id === id)
      )
        continue;
      neededAmenities += Math.min(
        regionalAmenities,
        Math.max(0, needed(recipient) - (recipient.id === city.id ? amenities : 0)),
      );
      yieldValue += regionalYieldValue;
    }
  }
  const tight = city.population >= cityHousing(state, ctx, city) - 1;
  return (
    10 * neededAmenities * (AI?.AMENITY_VALUE ?? 6) +
    (amenityOnlyFor === undefined
      ? housing * (tight ? (AI?.HOUSING_VALUE_TIGHT ?? 4) : (AI?.HOUSING_VALUE_LOOSE ?? 1))
      : 0) +
    yieldValue
  );
}

export function sciencePreparation(
  state: Readonly<GameState>,
  ctx: Context,
  cities: readonly City[],
  focus: Memory['focus'],
) {
  const civ = cities[0]?.owner;
  const value = ctx.rules.constants.AIPLANNING?.SCIENCE_PREP_VALUE ?? 0;
  const desired = new Map<number, string>();
  if (
    civ !== undefined &&
    focus === 'science' &&
    state.tech.civs[civ]?.known.includes('tech.industrialization')
  ) {
    const top = cities
      .map((city) => ({ city, production: cityYields(state, ctx, city).production.total }))
      .sort((a, b) => b.production - a.production || a.city.id - b.city.id)
      .slice(0, 3);
    for (const { city } of top) {
      const zone = Object.values(state.districts.byTile).find(
        (site) =>
          site.city === city.id &&
          site.complete &&
          baseDistrictType(ctx.rules, site.type) === 'dist.industrial_zone',
      );
      if (!zone) desired.set(city.id, 'dist.industrial_zone');
      else if (!zone.buildings.some(({ id }) => id === 'bld.factory'))
        desired.set(city.id, 'bld.factory');
    }
  }
  return (city: number, item: string) => (desired.get(city) === item ? value : 0);
}

function districtChoices(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  plans: Memory['cityPlans'],
  focus: Memory['focus'],
  prep: ReturnType<typeof sciencePreparation>,
  holySiteFirst = false,
) {
  const assumed: AssumedSite[] = Object.entries(plans).flatMap(([id, plan]) =>
    state.cities[Number(id)]?.owner === city.owner
      ? Object.entries(plan).flatMap(([key, kind]) => {
          const tile = Number(key);
          return state.districts.byTile[tile] ||
            state.wonders.sites[tile] ||
            Object.values(state.wonders.built).some((wonder) => wonder.tile === tile)
            ? []
            : [{ tile, kind }];
        })
      : [],
  );
  const aqueduct = growthState(state, ctx, city) === 'capped';
  const water = waterHousing(state, ctx, city.tile);
  const known = (tile: number) => isExplored(state, city.owner, tile);
  const religionWeight = ctx.rules.records[state.civs[city.owner]?.leader ?? '']?.religionWeight;
  return Object.entries(plans[city.id] ?? {})
    .flatMap(([at, kind]) => {
      if (!kind.startsWith('dist.')) return [];
      const id = kind as DistrictTypeId;
      const tile = Number(at);
      const item = { kind: 'district' as const, id, tile };
      if (
        !known(tile) ||
        !districtPlacement(state, ctx, city, item, state.districts.byTile, { assumeOwned: true }).ok
      )
        return [];
      const nearby = assumed.filter((site) => site.tile !== tile);
      const plan = ctx.rules.records[id]?.plan as { minAdjacency?: number | null } | undefined;
      const needsDiscount =
        !state.districts.byTile[tile] &&
        plan?.minAdjacency != null &&
        adjacency(state, ctx, city.owner, id, tile, nearby, known).total < plan.minAdjacency;
      if (needsDiscount && !districtCost(state, ctx, city, id).discounted) return [];
      const holy =
        baseDistrictType(ctx.rules, id) === 'dist.holy_site' &&
        holySiteFirst &&
        (typeof religionWeight !== 'number' ||
          religionWeight >= 10 ||
          adjacency(state, ctx, city.owner, id, tile, nearby, known).total >= 30);
      const priority =
        holy || (aqueduct && id === 'dist.aqueduct' && aqueductHousing(water) - water >= 2);
      const value =
        (ctx.rules.constants.AI?.DISTRICT_VALUE_SCALE ?? 2) *
          buildValue(
            state,
            ctx,
            city,
            id,
            tile,
            nearby,
            cityPlanWeight(state, ctx, city, id, focus),
            known,
          ) +
        prep(city.id, id);
      return [{ item, priority, value, holy }];
    })
    .sort(
      (a, b) =>
        Number(b.priority) - Number(a.priority) ||
        b.value - a.value ||
        (ctx.rules.order.dist ?? []).indexOf(a.item.id) -
          (ctx.rules.order.dist ?? []).indexOf(b.item.id) ||
        a.item.tile - b.item.tile,
    );
}

function districtSitePurchase(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  tile: number,
  purchase: ReturnType<typeof purchaseBudget>,
) {
  if (!purchase.available()) return;
  const civ = city.owner;
  const expense = goldBalance(state, ctx, civ).parts.reduce(
    (sum, { value }) => sum - Math.min(value, 0),
    0,
  );
  const command = { type: 'PurchaseTile', civ, city: city.id, tile } as const;
  if (
    state.civs[civ]!.gold >=
      tilePrice(state, ctx, city, tile) +
        ctx.rules.constants.AI!.TILE_BUY_UPKEEP_TURNS! * expense &&
    validateCommand(state, command, ctx).ok
  )
    return command;
}

function claimDistrictSite(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  tile: number,
  purchase: ReturnType<typeof purchaseBudget>,
) {
  if (state.map.tiles[tile]?.city === city.id) return true;
  const command = districtSitePurchase(state, ctx, city, tile, purchase);
  return command !== undefined && purchase(command);
}

export function planLoyaltyAmenities(
  state: Readonly<GameState>,
  ctx: Context,
  cities: readonly City[],
  warnings: ReadonlySet<number>,
  plans: Memory['cityPlans'],
  focus: Memory['focus'],
  attempt: (command: Command) => boolean,
  purchase: ReturnType<typeof purchaseBudget>,
) {
  const candidates = cities.filter(
    (city) =>
      warnings.has(city.id) &&
      !city.captureChoice &&
      !city.queue.length &&
      amenitySurplus(state, ctx, city) < 0,
  );
  if (!candidates.length) return;
  const civ = candidates[0]!.owner;
  const options = legalCommands(state, civ, ctx);
  for (const city of candidates) {
    const buildings = options.flatMap((command) => {
      if (command.type !== 'SetQueue' || command.city !== city.id) return [];
      const item = command.items[0];
      if (item?.kind !== 'building') return [];
      const value = buildingUtility(state, ctx, city, item.id, undefined, city.id);
      return value > 0 ? [{ command, value }] : [];
    });
    if (buildings.sort((a, b) => b.value - a.value).some(({ command }) => attempt(command)))
      continue;
    for (const { item } of districtChoices(state, ctx, city, plans, focus, () => 0)) {
      if (baseDistrictType(ctx.rules, item.id) !== 'dist.entertainment_complex') continue;
      if (!claimDistrictSite(state, ctx, city, item.tile, purchase)) continue;
      if (attempt({ type: 'SetQueue', civ, city: city.id, items: [item], repeat: false })) break;
    }
  }
}

export function planCityProduction(
  state: Readonly<GameState>,
  ctx: Context,
  cities: City[],
  plans: Memory['cityPlans'],
  focus: Memory['focus'],
  attempt: (command: Command | undefined) => boolean,
  wantedBuilders = 0,
  purchase = purchaseBudget(ctx.rules, attempt),
  levy?: () => void,
  warPlanned = state.ai[cities[0]?.owner ?? -1]?.warTarget != null,
  view?: ReturnType<typeof aiView>,
  debug?: AIDebugInfo['production'],
) {
  const civ = cities[0]?.owner;
  if (civ === undefined) return;
  const { AI, AIPLANNING, AIWORLD } = ctx.rules.constants;
  const productionView = view ?? aiView(state, civ, ctx);
  const scoring = productionValue(state, ctx, civ, focus, productionView);
  const aiControlled = !state.civs[civ]?.isHuman || ctx.options.autoplayCiv === civ;
  const militaryValue =
    scoring && state.civs[civ]?.kind === 'major' && aiControlled ? AI?.MIL_VALUE : undefined;
  const warnings = scoring ? productionView.wonderRaceWarnings() : [];
  const production = (city: City) => cityYields(state, ctx, city).production.total;
  const wonderCity = scoring
    ? cities.toSorted((a, b) => production(b) - production(a) || a.id - b.id)[0]?.id
    : undefined;
  const losesRace = (city: City, item: Queue['items'][number] | undefined) =>
    item?.kind === 'wonder' &&
    warnings.some(
      ({ wonder, turnsLeft }) =>
        wonder === item.id && turnsLeft < wonderTurns(state, ctx, city, item),
    );
  const wonderQueued = (city: City) =>
    cities.some((other) =>
      other.queue.some(
        (item, index) =>
          item.kind === 'wonder' && !(city.id === other.id && index === 0 && losesRace(city, item)),
      ),
    );
  const districtProject = (item: Queue['items'][number] | undefined) =>
    item?.kind === 'project' && ctx.rules.records[item.id]?.kind === 'district';
  const prep = sciencePreparation(state, ctx, cities, focus);
  const buildingValue = (city: City, id: Building) =>
    buildingUtility(state, ctx, city, id, scoring?.buildingYieldValue) + prep(city.id, id);
  const gold = () => state.civs[civ]!.gold;
  const clean = (city: City, item?: Queue['items'][number]) =>
    !(
      item?.kind === 'unit' &&
      item.id === 'unit.settler' &&
      amenitySurplus(state, ctx, city) <= -3
    );
  const availableForVictory = (city: City) => {
    if (city.captureChoice) return false;
    const item = city.queue[0];
    return (
      !item ||
      !clean(city, item) ||
      ctx.itemGate(state, ctx, city.id, item, 'complete') === 'blocked' ||
      (item.kind === 'building' && buildingTarget(state, ctx.rules, city, item.id) === undefined) ||
      (item.kind === 'project' &&
        districtProject(item) &&
        (!!scoring || !projectActive(state, ctx.rules, city, item.id)))
    );
  };
  const waiting = cities.filter((city) => city.queue[0] && clean(city, city.queue[0]));
  const religionAI = aiControlled && !!ctx.rules.constants.AIWORLD && !!ctx.rules.constants.REL;
  const hasDistrict = (id: string) =>
    Object.values(state.districts.byTile).some(
      ({ city, type }) =>
        state.cities[city]?.owner === civ && baseDistrictType(ctx.rules, type) === id,
    ) ||
    cities.some((city) =>
      city.queue.some(
        (item) => item.kind === 'district' && baseDistrictType(ctx.rules, item.id) === id,
      ),
    );
  const holySiteFirst = () =>
    religionAI && !hasDistrict('dist.holy_site') && !hasDistrict('dist.campus');
  const religion = religionAI && foundedReligion(state, civ);
  const beliefFaith = () =>
    (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).reduce(
      (sum, { effect, source }) =>
        source.kind === 'belief' &&
        effect.kind === 'yield.flat' &&
        effect.scope === 'civ' &&
        effect.params.yield === 'faith' &&
        typeof effect.params.amount === 'number'
          ? sum + effect.params.amount
          : sum,
      0,
    );
  const templeBonus =
    religion &&
    !religion.enhanced &&
    state.civs[civ]!.faith +
      10 *
        cities.reduce(
          (sum, city) => sum + cityYields(state, ctx, city).faith.total,
          beliefFaith(),
        ) >=
      ctx.rules.constants.REL!.ENHANCE_COST!
      ? 10 * (ctx.rules.constants.AIWORLD?.TEMPLE_ENHANCE_BONUS ?? 0)
      : 0;
  const queueOptions = () => {
    const options = legalCommands(state, civ, ctx).filter((command): command is Queue => {
      if (command.type !== 'SetQueue') return false;
      const item = command.items[0];
      return (
        item?.kind !== 'district' &&
        (item?.kind !== 'project' ||
          ctx.rules.records[item.id]?.kind !== 'victory' ||
          ctx.itemGate(state, ctx, command.city, item, 'complete') !== 'blocked')
      );
    });
    if (focus !== 'culture') return options;
    const best = new Map<string, { city: number; production: number }>();
    const cultureProject = (command: Queue) => {
      const item = command.items[0];
      return item?.kind === 'project' && ctx.rules.records[item.id]?.victory === 'culture'
        ? item.id
        : undefined;
    };
    for (const command of options) {
      const id = cultureProject(command);
      if (!id) continue;
      const city = state.cities[command.city]!;
      const production = cityYields(state, ctx, city).production.total;
      const current = best.get(id);
      if (
        !current ||
        production > current.production ||
        (production === current.production && city.id < current.city)
      )
        best.set(id, { city: city.id, production });
    }
    return options.filter((command) => {
      const id = cultureProject(command);
      return !id || best.get(id)?.city === command.city;
    });
  };
  const projectValue = (command: Queue) => {
    const item = command.items[0];
    const row = item?.kind === 'project' ? ctx.rules.records[item.id] : undefined;
    if (row?.kind !== 'victory') return undefined;
    return row.victory === focus
      ? (AIPLANNING?.VICTORY_PROJECT_UTILITY ?? 0)
      : warPlanned
        ? 0
        : (AIPLANNING?.VICTORY_PROJECT_UTILITY_OTHER ?? 0);
  };
  const queue = (city: City, command: Queue | undefined) => {
    if (!attempt(command)) return false;
    if (command && projectValue(command) !== undefined)
      manageCity(state, ctx, city, focus, attempt);
    return true;
  };
  const buildTurns = (city: City, remaining: number, rate: number) =>
    remaining <= city.overflow
      ? 1
      : rate > 0
        ? Math.ceil((remaining - city.overflow) / rate)
        : Infinity;
  const fillQueue = (city: City, options: Queue[]) => {
    const rate = scoring ? production(city) : 0;
    const samples =
      debug && new Map<Queue['items'][number], AIDebugInfo['production'][number][number]>();
    const timed = (item: Queue['items'][number], value: number, remaining: number) => {
      const turns = buildTurns(city, remaining, rate);
      const utility = scoring ? scoring.score(value / 10, turns) : value;
      samples?.set(item, {
        item,
        value: scoring ? value / 10 : value,
        turns: Number.isFinite(turns) ? turns : null,
        utility,
      });
      return utility;
    };
    const local = options.filter((command) => {
      if (command.city !== city.id || !clean(city, command.items[0])) return false;
      const value = projectValue(command);
      return value === undefined || (value > 0 && validateCommand(state, command, ctx).ok);
    });
    const normal = local.filter(
      ({ items: [item] }) =>
        item?.kind !== 'wonder' &&
        item?.kind !== 'repair' &&
        !districtProject(item) &&
        !(
          militaryValue !== undefined &&
          item?.kind === 'unit' &&
          unitSlot(ctx.rules, item.id) === 'military'
        ),
    );
    const canStartWonder = city.id === wonderCity && !wonderQueued(city);
    const military = () => {
      if (militaryValue === undefined) return;
      const { landMilitary, militaryTarget, hostileMilitary } = productionView.automation;
      const queued = productionView.cities.flatMap((entry) =>
        entry.id === city.id ? [] : entry.queue.filter((item) => item.kind === 'unit'),
      );
      const landQueued = queued.filter((item) => unitSlot(ctx.rules, item.id) === 'military');
      const defending = productionView.memory?.posture === 'defend';
      const threatenedCities = defending
        ? productionView.strategy().threat.filter(({ threatened }) => threatened).length
        : undefined;
      const deficit = militaryTarget(threatenedCities) - landMilitary().length - landQueued.length;
      if (deficit <= 0) return;
      const cavalry = hostileMilitary().filter(({ type }) =>
        ['uclass.light_cavalry', 'uclass.heavy_cavalry'].includes(
          String(ctx.rules.records[type]?.class),
        ),
      ).length;
      const upkeep = (id: (typeof queued)[number]['id']) =>
        Number(ctx.rules.records[id]?.upkeep ?? 0);
      const queuedUpkeep = queued.reduce((sum, { id }) => sum + upkeep(id), 0);
      const balanceByUpkeep = new Map<number, number>();
      const affordable = (id: (typeof queued)[number]['id']) => {
        const extra = upkeep(id);
        if (defending || extra === 0) return true;
        const total = queuedUpkeep + extra;
        if (!balanceByUpkeep.has(total))
          balanceByUpkeep.set(total, goldBalance(state, ctx, civ, undefined, total).total);
        return balanceByUpkeep.get(total)! >= 0;
      };
      const types = local.flatMap((command) => {
        const item = command.items[0];
        if (item?.kind !== 'unit') return [];
        const row = ctx.rules.records[item.id];
        const resource = requiredResource(ctx.rules, item.id);
        if (
          (row?.class !== 'uclass.melee' && row?.class !== 'uclass.anti_cavalry') ||
          (row.civ != null && row.civ !== state.civs[civ]?.civType) ||
          (resource !== null &&
            !hasFreeResourceSlot(
              state,
              ctx,
              civ,
              resource,
              queued.filter(({ id }) => requiredResource(ctx.rules, id) === resource).length,
            )) ||
          !affordable(item.id) ||
          !validateCommand(state, command, ctx).ok
        )
          return [];
        return [
          {
            command,
            preferred: cavalry >= 2 && row.class === 'uclass.anti_cavalry',
            cs: Number(row.cs ?? 0),
          },
        ];
      });
      const best = types.sort(
        (a, b) => Number(b.preferred) - Number(a.preferred) || b.cs - a.cs,
      )[0];
      return best && { command: best.command, value: 10 * militaryValue * deficit };
    };
    const militaryCandidate = military();
    const ranked = local
      .flatMap((command) => {
        const item = command.items[0];
        const project = projectValue(command);
        if (project !== undefined) return [{ command, value: project }];
        if (item?.kind === 'wonder') {
          if (!scoring || !canStartWonder || !isExplored(state, civ, item.tile)) return [];
          const reserved = plans[city.id]?.[item.tile];
          if (reserved !== undefined && reserved !== item.id) return [];
          const turns = wonderTurns(state, ctx, city, item);
          if (turns > AIWORLD!.WONDER_MAX_TURNS! || losesRace(city, item)) return [];
          const value = scoring.wonder(city, item);
          if (value === undefined) return [];
          const utility = scoring.score(value, turns);
          samples?.set(item, { item, value, turns, utility });
          return [{ command, value: utility }];
        }
        if (item?.kind === 'repair') {
          if (!scoring) return [];
          const value = timed(
            item,
            10 * scoring.repair(city, item),
            productionRemaining(state, ctx.rules, city, item),
          );
          return value > 0 ? [{ command, value }] : [];
        }
        if (item?.kind === 'building')
          return [
            {
              command,
              value: timed(
                item,
                buildingValue(city, item.id) + (item.id === 'bld.temple' ? templeBonus : 0),
                productionRemaining(state, ctx.rules, city, item),
              ),
            },
          ];
        if (item?.kind !== 'unit') return [];
        if (militaryCandidate?.command === command)
          return [
            {
              command,
              value: timed(
                item,
                militaryCandidate.value,
                productionRemaining(state, ctx.rules, city, item),
              ),
            },
          ];
        if (item.id !== 'unit.builder' || !wantedBuilders) return [];
        const have =
          Object.values(state.units).filter(
            (unit) => unit.owner === civ && unit.type === 'unit.builder',
          ).length +
          cities
            .flatMap((entry) => entry.queue)
            .filter((queued) => queued.kind === 'unit' && queued.id === 'unit.builder').length;
        const value = 10 * AI!.BUILDER_VALUE! * Math.max(0, wantedBuilders - have);
        return value > 0
          ? [
              {
                command,
                value: timed(item, value, productionRemaining(state, ctx.rules, city, item)),
              },
            ]
          : [];
      })
      .sort((a, b) => b.value - a.value);
    const best = ranked[0];
    const districts = districtChoices(state, ctx, city, plans, focus, prep, holySiteFirst())
      .map((entry) => {
        if (!scoring) return entry;
        const site = state.districts.byTile[entry.item.tile];
        const remaining =
          site?.city === city.id && site.type === entry.item.id
            ? site.cost - site.progress
            : districtCost(state, ctx, city, entry.item.id).total;
        return { ...entry, value: timed(entry.item, entry.value, remaining) };
      })
      .sort((a, b) => Number(b.priority) - Number(a.priority) || b.value - a.value);
    if (debug && samples)
      debug[city.id] = [
        ...ranked.map(({ command, value }) => ({ item: command.items[0]!, value })),
        ...districts,
      ]
        .sort((a, b) => b.value - a.value)
        .slice(0, 5)
        .map(
          ({ item, value }) => samples.get(item) ?? { item, value, utility: value, turns: null },
        );
    const shrine =
      religionAI &&
      local.find(({ items: [item] }) => item?.kind === 'building' && item.id === 'bld.shrine');
    if (shrine && !districts.some(({ holy }) => holy) && queue(city, shrine)) return;
    const threshold = (AIWORLD?.PROJECT_FALLBACK_UTILITY ?? 0) / 10;
    const fallback =
      scoring && (best?.value ?? 0) < threshold
        ? local
            .flatMap((command) => {
              const item = command.items[0];
              return item?.kind === 'project' && projectActive(state, ctx.rules, city, item.id)
                ? [{ command, value: scoring.project(item) }]
                : [];
            })
            .sort((a, b) => b.value - a.value)[0]?.command
        : undefined;
    const districtQueue = (item: (typeof districts)[number]['item']): Queue => ({
      type: 'SetQueue',
      civ,
      city: city.id,
      items: [item],
      repeat: false,
    });
    const queueDistrict = (item: (typeof districts)[number]['item']) =>
      claimDistrictSite(state, ctx, city, item.tile, purchase) && attempt(districtQueue(item));
    if (scoring && scoring.topChoices > 1) {
      for (const { item, priority } of districts) if (priority && queueDistrict(item)) return;
      const candidates = [
        ...ranked
          .filter(
            ({ command, value }) =>
              (!fallback || value >= threshold) && validateCommand(state, command, ctx).ok,
          )
          .map(({ command, value }) => ({ value, start: () => queue(city, command) })),
        ...districts
          .filter(
            ({ item, priority, value }) =>
              !priority &&
              value > 0 &&
              (!fallback || value >= threshold) &&
              (state.map.tiles[item.tile]?.city === city.id
                ? validateCommand(state, districtQueue(item), ctx).ok
                : ctx.itemGate(state, ctx, city.id, item, 'queue') === null &&
                  districtSitePurchase(state, ctx, city, item.tile, purchase) !== undefined),
          )
          .map(({ item, value }) => ({ value, start: () => queueDistrict(item) })),
      ].sort((a, b) => b.value - a.value);
      const [selected] = candidates.splice(scoring.pickRank(candidates.length), 1);
      if (selected?.start() || candidates.some(({ start }) => start())) return;
    } else
      for (const { item, priority, value } of districts) {
        if (!priority && (value <= (best?.value ?? 0) || (fallback && value < threshold))) break;
        if (queueDistrict(item)) return;
      }
    const current = city.queue[0];
    const item = fallback?.items[0];
    if (current?.kind === 'project' && item?.kind === 'project' && current.id === item.id) return;
    queue(
      city,
      fallback ??
        best?.command ??
        normal[0] ??
        (city.queue.length
          ? { type: 'SetQueue', civ, city: city.id, items: [], repeat: false }
          : undefined),
    );
  };
  const options = queueOptions();
  const matchingProjects = options.filter((command) => {
    const item = command.items[0];
    return (
      item?.kind === 'project' &&
      ctx.rules.records[item.id]?.victory === focus &&
      (projectValue(command) ?? 0) > 0
    );
  });
  if (matchingProjects.length) {
    const ranked = cities
      .filter(availableForVictory)
      .map((city) => ({ city, production: cityYields(state, ctx, city).production.total }))
      .sort((a, b) => b.production - a.production || a.city.id - b.city.id);
    for (const { city } of ranked)
      for (const command of matchingProjects)
        if (
          command.city === city.id &&
          validateCommand(state, command, ctx).ok &&
          queue(city, command)
        )
          break;
  }
  const canFill = (city: City) =>
    !city.captureChoice &&
    (!city.queue[0] ||
      !clean(city, city.queue[0]) ||
      losesRace(city, city.queue[0]) ||
      (scoring && districtProject(city.queue[0])));
  const ordered = cities.toSorted((a, b) => a.id - b.id);
  if (holySiteFirst())
    for (const city of ordered) {
      if (!holySiteFirst()) break;
      if (!canFill(city)) continue;
      for (const { item, holy } of districtChoices(state, ctx, city, plans, focus, prep, true))
        if (
          holy &&
          claimDistrictSite(state, ctx, city, item.tile, purchase) &&
          attempt({ type: 'SetQueue', civ, city: city.id, items: [item], repeat: false })
        )
          break;
    }
  const regionalPriority = new Map<City['id'], number>();
  if (scoring) {
    const eligible = new Map(ordered.filter(canFill).map((city) => [city.id, city]));
    const contenders = new Map<Building, City[]>();
    for (const {
      city: id,
      items: [item],
    } of options) {
      const city = eligible.get(id);
      if (!city || item?.kind !== 'building' || !ctx.rules.records[item.id]?.aoe) continue;
      const group = contenders.get(item.id) ?? [];
      group.push(city);
      contenders.set(item.id, group);
    }
    for (const [id, group] of contenders) {
      if (group.length < 2) continue;
      for (const city of group) {
        const remaining = productionRemaining(state, ctx.rules, city, { kind: 'building', id });
        const utility = buildingValue(city, id) / buildTurns(city, remaining, production(city));
        regionalPriority.set(city.id, Math.max(utility, regionalPriority.get(city.id) ?? 0));
      }
    }
  }
  const regionalOrder = ordered
    .filter((city) => regionalPriority.has(city.id))
    .sort((a, b) => regionalPriority.get(b.id)! - regionalPriority.get(a.id)! || a.id - b.id)
    .values();
  for (const city of ordered) {
    const next = regionalPriority.has(city.id) ? regionalOrder.next().value! : city;
    if (canFill(next)) fillQueue(next, options);
  }
  levy?.();
  const reserve =
    10 *
    ((AI?.GOLD_RESERVE_BASE ?? 40) +
      (AI?.GOLD_RESERVE_PER_ERA ?? 15) * districtEra(state, ctx.rules, civ));
  const purchases = waiting
    .flatMap((city) => {
      const item = city.queue[0];
      if (
        !item ||
        (item.kind !== 'unit' && item.kind !== 'building') ||
        !clean(city, item) ||
        ctx.rules.records[item.id]?.goldPurchase !== true
      )
        return [];
      const effective = itemProduction(state, ctx, city, item, production(city));
      if (effective <= 0) return [];
      const turns = Math.max(
        1,
        Math.ceil((productionRemaining(state, ctx.rules, city, item) - city.overflow) / effective),
      );
      if (turns < AI!.PURCHASE_MIN_TURNS!) return [];
      return [
        {
          city,
          item,
          turns,
          value: item.kind === 'building' ? buildingValue(city, item.id) : 0,
        },
      ];
    })
    .sort((a, b) => b.value * a.turns - a.value * b.turns || a.city.id - b.city.id);
  for (const { city, item } of purchases) {
    if (
      gold() - goldPrice(state, ctx.rules, city, item, ctx) >= reserve &&
      purchase({ type: 'PurchaseItem', civ, city: city.id, item, currency: 'gold' })
    ) {
      if (!city.queue.length) fillQueue(city, queueOptions());
    }
  }
}

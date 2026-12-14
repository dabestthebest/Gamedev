import { cityYields } from '#rules/api.ts';
import type { GameEvent, GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { isPassableMapLand, mapDistance, mapNeighbours } from '#rules/setup.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;

export function empire(state: Readonly<GameState>, ctx: Context, civ: number) {
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  const yields = cities.map((city) => cityYields(state, ctx, city));
  const income = (kind: 'science' | 'culture' | 'gold') =>
    yields.reduce((sum, value) => sum + value[kind].total, 0);
  const levy = new Set(
    Object.values(state.cityStates.states).flatMap(({ levy }) => levy?.units ?? []),
  );
  return {
    focus: state.ai[civ]?.focus ?? null,
    cities: cities.length,
    population: cities.reduce((sum, city) => sum + city.population, 0),
    techs: state.tech.civs[civ]?.known.length ?? 0,
    policies: state.culture.civs[civ]?.policies.length ?? 0,
    science: income('science'),
    culture: income('culture'),
    gold: income('gold'),
    bestProduction: Math.max(0, ...yields.map(({ production }) => production.total)),
    military: Object.values(state.units).filter(
      ({ owner, type, id }) =>
        owner === civ &&
        !levy.has(id) &&
        ctx.rules.records[String(ctx.rules.records[type]?.class)]?.military,
    ).length,
  };
}

const completions = new Set<GameEvent['type']>([
  'TechResearched',
  'EurekaTriggered',
  'PolicyAdopted',
  'ItemProduced',
  'ProjectCompleted',
  'DistrictCompleted',
  'BuildingCompleted',
  'WonderCompleted',
  'CityFounded',
  'CityGrew',
  'TileClaimed',
  'GreatPersonRecruited',
  'PantheonFounded',
  'ReligionFounded',
  'AgeStarted',
  'CombatResolved',
  'VillageEntered',
  'NaturalWonderDiscovered',
  'CivsMet',
  'CityStateMet',
  'TradeRouteStarted',
  'EnvoysEarned',
]);

export function majorObservation() {
  let known = 0;
  let policies = 0;
  let streak = 0;
  let ended: number | null = null;
  const completed = new Set<number>();
  const data = {
    eras: [] as { turn: number; focus: GameState['ai'][number]['focus'] }[],
    policy20: null as { turn: number; focus: GameState['ai'][number]['focus'] } | null,
    shortfalls: [] as number[],
    debtDisbands: 0,
    emptyTurns: 0,
    emptyStreak: 0,
    turns: 0,
    cadenceTurns: 0,
    landOut: null as { turn: number; focus: GameState['ai'][number]['focus'] } | null,
  };
  return {
    data,
    complete(turn: number) {
      completed.add(turn);
    },
    event(event: GameEvent, focus: GameState['ai'][number]['focus']) {
      switch (event.type) {
        case 'TechResearched':
          if (
            event.tech !== 'tech.future_tech' &&
            ++known >= 10 &&
            known <= 40 &&
            (known - 10) % 6 === 0
          )
            data.eras.push({ turn: event.turn, focus });
          break;
        case 'PolicyAdopted':
          if (++policies === 20) data.policy20 = { turn: event.turn, focus };
          break;
        case 'TreasuryShortfall':
          if (data.shortfalls.at(-1) !== event.turn) data.shortfalls.push(event.turn);
          break;
        case 'UnitRemoved':
          if (event.cause === 'deficit') data.debtDisbands++;
          break;
      }
    },
    end(turn: number) {
      data.turns++;
      ended = turn;
    },
    finishRound() {
      const turn = ended;
      ended = null;
      const complete = turn !== null && completed.has(turn);
      completed.clear();
      if (turn === null || turn < 6) return;
      data.cadenceTurns++;
      if (complete) streak = 0;
      else {
        data.emptyTurns++;
        data.emptyStreak = Math.max(data.emptyStreak, ++streak);
      }
    },
  };
}

export function landSites(state: Readonly<GameState>, rules: Ruleset, civ: number) {
  const minLand = rules.constants.AI?.SETTLE_MIN_LAND_R2 ?? 8;
  const sites = state.map.tiles.flatMap((tile, at) => {
    if (tile.naturalWonder || tile.feature === 'feat.oasis' || !isPassableMapLand(state, at))
      return [];
    const nearby = new Set([
      at,
      ...mapNeighbours(state, at).flatMap((n) => [n, ...mapNeighbours(state, n)]),
    ]);
    return [...nearby].filter((n) => isPassableMapLand(state, n)).length >= minLand ? [at] : [];
  });
  const minDistance = rules.constants.CITY?.CITY_MIN_DISTANCE ?? 4;
  let home = state.map.tiles[state.map.starts[civ]!]!.landmass;
  return (current: Readonly<GameState>) => {
    const centers = Object.values(current.cities);
    const wonders = new Set(Object.values(current.wonders.built).map(({ tile }) => tile));
    const capital = current.civs[civ]?.originalCapital;
    const city = capital == null ? undefined : current.cities[capital];
    if (city) home = current.map.tiles[city.tile]!.landmass;
    return sites.some((at) => {
      const { owner, landmass, feature } = current.map.tiles[at]!;
      return (
        landmass === home &&
        feature !== 'feat.oasis' &&
        (owner === null || owner === civ) &&
        !current.districts.byTile[at] &&
        !current.wonders.sites[at] &&
        !wonders.has(at) &&
        centers.every(({ tile }) => mapDistance(current.map, at, tile) >= minDistance)
      );
    });
  };
}

export function observeEvents(
  observers: ReturnType<typeof majorObservation>[],
  state: Readonly<GameState>,
  events: readonly GameEvent[],
) {
  for (const event of events) {
    if (event.type === 'CivTurnEnded') observers[event.civ]?.end(event.turn);
    const civ = 'civ' in event ? event.civ : event.type === 'UnitRemoved' ? event.owner : null;
    if (typeof civ === 'number') observers[civ]?.event(event, state.ai[civ]?.focus ?? null);
    if (event.turn < 6 || !completions.has(event.type)) continue;
    if (event.type === 'TileClaimed' && event.cause !== 'culture' && event.cause !== 'growth')
      continue;
    const seats =
      event.type === 'CombatResolved'
        ? [event.attacker.civ, event.defender.civ]
        : event.type === 'CivsMet'
          ? [event.a, event.b]
          : [
              'civ' in event && typeof event.civ === 'number'
                ? event.civ
                : 'city' in event && typeof event.city === 'number'
                  ? state.cities[event.city]?.owner
                  : 'unit' in event && typeof event.unit === 'number'
                    ? state.units[event.unit]?.owner
                    : 'tile' in event && typeof event.tile === 'number'
                      ? state.map.tiles[event.tile]?.owner
                      : null,
            ];
    for (const seat of seats) if (seat != null) observers[seat]?.complete(event.turn);
  }
  if (events.some(({ type }) => type === 'RoundStarted'))
    for (const observer of observers) observer.finishRound();
}

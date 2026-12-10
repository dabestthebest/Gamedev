import type { Ruleset } from '#data/ruleset.ts';
import type { CityId, ReligionId } from '#rules/state/ids.ts';
import { distributeFollowers, majorityOf } from './followers.ts';

export interface PressureCity {
  id: CityId;
  tile: number;
  population: number;
  holySite: boolean;
  holyCity: ReligionId | null;
  pressure: Readonly<Record<string, number>>;
  majority: ReligionId | null;
}

export interface PressureWorld {
  cities: readonly PressureCity[];
  routes: readonly { origin: CityId; destination: CityId }[];
  distance(a: number, b: number): number;
  percent(city: PressureCity, religion: ReligionId): number;
}

export function pressureParts(
  { cities, routes, distance, percent }: PressureWorld,
  target: PressureCity,
  rel: Ruleset['constants'][string],
) {
  const parts: {
    label: string;
    params: Record<string, number | string>;
    religion: ReligionId;
    value: number;
  }[] = [];
  if (target.holyCity) {
    const religion = target.holyCity;
    parts.push({
      label: 'BD_REL_HOLY_CITY',
      params: { religion },
      religion,
      value: rel.HOLY_CITY_SELF_PRESSURE!,
    });
  }
  for (const source of cities) {
    const religion = source.majority;
    if (
      !religion ||
      source.id === target.id ||
      distance(source.tile, target.tile) > rel.PRESSURE_RANGE!
    )
      continue;
    const holySite = Number(source.holySite);
    const holyCity = Number(source.holyCity === religion);
    const pct = percent(source, religion);
    parts.push({
      label: 'BD_REL_CITY',
      params: { city: source.id, religion, holySite, holyCity, pct },
      religion,
      value: Math.floor(
        (rel.BASE_PRESSURE! *
          (holySite ? rel.HOLY_SITE_PRESSURE_MULT! : 1) *
          (holyCity ? rel.HOLY_CITY_PRESSURE_MULT! : 1) *
          (100 + pct)) /
          100,
      ),
    });
  }
  for (const { origin, destination } of routes) {
    const partner = origin === target.id ? destination : destination === target.id ? origin : null;
    if (partner === null) continue;
    const source = cities.find(({ id }) => id === partner);
    const religion = source?.majority;
    if (!source || !religion) continue;
    const pct = percent(source, religion);
    parts.push({
      label: 'BD_REL_ROUTE',
      params: { city: partner, religion, pct },
      religion,
      value: Math.floor((rel.TRADE_ROUTE_PRESSURE! * (100 + pct)) / 100),
    });
  }
  return parts;
}

export function projectFollowers(
  world: PressureWorld,
  rel: Ruleset['constants'][string],
  ownCities: ReadonlySet<CityId>,
  holyCity: CityId,
  religion: ReligionId,
  turns: number,
) {
  let cities = world.cities.map((city) => {
    if (city.id !== holyCity) return city;
    const total = Object.values(city.pressure).reduce((sum, pressure) => sum + pressure, 0);
    const pressure = { ...city.pressure, [religion]: total * rel.FOUNDING_PRESSURE_MULT! };
    return {
      ...city,
      holyCity: religion,
      pressure,
      majority: majorityOf(distributeFollowers(pressure, city.population), city.population),
    };
  });
  let followerTurns = 0;
  let ownFollowingTurns = 0;
  for (let turn = 0; turn < turns; turn++) {
    const snapshot = { ...world, cities };
    cities = cities.map((city) => {
      const pressure = { ...city.pressure };
      for (const part of pressureParts(snapshot, city, rel))
        pressure[part.religion] = (pressure[part.religion] ?? 0) + part.value;
      const followers = distributeFollowers(pressure, city.population);
      const majority = majorityOf(followers, city.population);
      if (!ownCities.has(city.id)) followerTurns += followers[religion] ?? 0;
      else if (majority === religion) ownFollowingTurns++;
      return { ...city, pressure, majority };
    });
  }
  return { foreignFollowers: followerTurns / turns, ownFollowing: ownFollowingTurns / turns };
}

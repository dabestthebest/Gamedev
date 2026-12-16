import {
  amenities,
  amenitySurplus,
  attitude,
  housingMultiplier,
  isSource,
  partnerTradeGold,
  routeYields,
  tradeCapacity,
  warWearinessAmenityLoss,
} from '#rules/api.ts';
import type { createContext, GameState } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';

export function watchSnapshot(
  state: Readonly<GameState>,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  civ: number,
  turn: number,
  gold: number,
) {
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  const capital = cities.find(({ id }) => id === state.civs[civ]?.capital);
  const units = Object.values(state.units).filter(({ owner }) => owner === civ);
  const routes = Object.values(state.trade.routes);
  const owned = routes.filter(({ owner }) => owner === civ);
  const routeGold = routes.reduce((sum, route) => {
    if (route.owner === civ) return sum + routeYields(state, ctx, route).gold.total;
    return (
      sum +
      (state.cities[route.destination]?.owner === civ
        ? partnerTradeGold(state, ctx.rules, route.owner, civ)
        : 0)
    );
  }, 0);
  const cityStates = Object.entries(state.cityStates.states).filter(
    ([id]) => state.civs[Number(id)]?.alive,
  );
  const camps = Object.keys(state.world.camps).length;
  return {
    civ,
    turn,
    capital: capital?.population ?? null,
    cities: cities.length,
    housing: cities.map((city) => housingMultiplier(state, ctx, city)),
    amenities: cities.map((city) => amenitySurplus(state, ctx, city)),
    ...([50, 100, 150, 200].includes(turn)
      ? {
          warWearinessAmenitiesLost: cities.reduce(
            (sum, city) => sum + warWearinessAmenityLoss(state, ctx, city),
            0,
          ),
        }
      : {}),
    unrest: cities.filter((city) => amenities(state, ctx, city).unrest).length,
    specialists: cities.map(({ focus, specialists }) => ({
      focus,
      count: Object.values(specialists).reduce((sum, value) => sum + value, 0),
    })),
    districts: Object.values(state.districts.byTile).filter(
      ({ city, complete, type }) =>
        complete &&
        ctx.rules.records[type]?.specialty === true &&
        state.cities[city]?.owner === civ,
    ).length,
    worked: cities.reduce((sum, { worked }) => sum + worked.length, 0),
    improved: cities.reduce(
      (sum, { worked }) =>
        sum +
        worked.filter((tile) => {
          const plot = state.map.tiles[tile];
          return plot?.improvement && !plot.pillaged;
        }).length,
      0,
    ),
    ...(turn === 60
      ? {
          luxurySources: state.map.tiles.reduce(
            (count, { resource }, at) =>
              count +
              Number(
                resource !== null &&
                  ctx.rules.records[resource]?.class === 'luxury' &&
                  isSource(state, ctx, at, civ),
              ),
            0,
          ),
        }
      : {}),
    routes: owned.length,
    domestic: owned.filter(({ destination }) => state.cities[destination]?.owner === civ).length,
    capacity: tradeCapacity(state, ctx, civ),
    routeGold,
    gold,
    traders: units.filter(({ type }) => type === 'unit.trader').length,
    idleTraders: units.filter(
      ({ id, type }) => type === 'unit.trader' && !owned.some(({ trader }) => trader === id),
    ).length,
    suzerain: cityStates.filter(([, record]) => record.suzerain === civ).length,
    anySuzerain: cityStates.filter(([, record]) => record.suzerain !== null).length,
    cityStates: cityStates.length,
    majorities: cities.filter(({ id }) => state.religion.cities[id]?.majority).length,
    camps,
    campRaiders: Object.entries(state.world.homes).filter(
      ([id, home]) => home.kind === 'camp' && state.world.camps[home.tile]?.guard !== Number(id),
    ).length,
    attitudes: state.civs.flatMap((other) => {
      if (other.id === civ || other.kind !== 'major' || !other.alive) return [];
      const value = attitude(state, ctx.rules, civ, other.id);
      return value ? [value.band] : [];
    }),
  };
}

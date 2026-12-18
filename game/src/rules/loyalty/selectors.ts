import { pctOf } from '#core/fixed.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { foundingPreview, newCity } from '#rules/cities/founding.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CityId, CivId, UnitId } from '#rules/state/ids.ts';
import type { City, CityAcquisition } from '#rules/state/types.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import { fogState, isExplored } from '#rules/visibility/selectors.ts';
import { majorChange, protectedCity, turnsToZero } from './change.ts';
import { loyaltyLevel } from './effects.ts';
import {
  cityDistance,
  freeCityChange,
  isAllied,
  netPressure,
  pressureContributions,
  rawPressure,
} from './pressure.ts';
import { occupied } from './sources.ts';

export function transferLoyaltyStart(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  to: CivId,
  how: CityAcquisition['how'],
) {
  const loy = rules.constants.LOY!;
  const returned = how === 'returned' || (how === 'ceded' && city.founder === to);
  const revolt = state.loyalty.revolted[city.id];
  const recent =
    revolt?.from === to && state.meta.turn - revolt.turn < loy.LOYALTY_REVOLT_MEMORY_TURNS!;
  const key =
    state.civs[to]?.kind === 'freeCities'
      ? 'FREE_CITY'
      : returned
        ? recent
          ? 'CAPTURED'
          : 'RETURNED'
        : how.toUpperCase();
  return loy[`LOYALTY_START_${key}`]!;
}

function snapshot(state: Readonly<GameState>, city: City): Readonly<GameState> {
  return { ...state, cities: { ...state.cities, [city.id]: city } };
}

export function loyaltyOf(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  id: CityId,
  withoutUnit?: UnitId,
) {
  if (withoutUnit !== undefined) {
    const units = { ...state.units };
    delete units[withoutUnit];
    state = { ...state, units };
  }
  const city = state.cities[id];
  const level = loyaltyLevel(state, ctx.rules, id);
  if (!city || !level) return null;
  const { value } = state.loyalty.cities[id]!;
  const change = city.captureChoice ? breakdown('T10', []) : majorChange(state, ctx, city);
  const protectedFromRevolt = protectedCity(state, city);
  return {
    value,
    level,
    change,
    turnsToRevolt: turnsToZero(value, change.total, protectedFromRevolt),
    protected: protectedFromRevolt,
    occupied: occupied(state, city),
  };
}

export function pressureDetails(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  id: CityId,
) {
  const city = state.cities[id];
  if (!city || state.civs[city.owner]?.kind !== 'major') return null;
  const own: ReturnType<typeof breakdownPart>[] = [];
  const foreign: ReturnType<typeof breakdownPart>[] = [];
  for (const source of pressureContributions(state, ctx, city)) {
    if (isAllied(state, city.owner, source.civ)) continue;
    const part = {
      ...breakdownPart('BD_LOY_SOURCE', source.amount),
      params: {
        city: source.city,
        population: source.population,
        factor: source.factor,
        pct: source.pct,
      },
    };
    (source.civ === city.owner ? own : foreign).push(part);
  }
  const D = breakdown('T10', own);
  const F = breakdown('T10', foreign);
  return {
    own: D,
    foreign: F,
    rawP: rawPressure(ctx, D.total, F.total),
    p: netPressure(ctx, D.total, F.total),
  };
}

export function freeCityStatus(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, id: CityId) {
  const city = state.cities[id];
  const record = state.loyalty.cities[id];
  if (!city || !record || state.civs[city.owner]?.kind !== 'freeCities') return null;
  const offer = state.loyalty.joinOffers[id];
  const { target, change } =
    offer === undefined
      ? freeCityChange(state, ctx, city)
      : { target: offer, change: breakdown('T10', []) };
  return {
    value: record.value,
    target,
    change,
    turnsToJoin: turnsToZero(record.value, change.total),
    barred: [...(state.loyalty.barred[id] ?? [])],
  };
}

export function foundingLoyalty(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  tile: TileIndex,
) {
  const loy = ctx.rules.constants.LOY!;
  const city = newCity(ctx.rules, state.meta.nextId, civ, tile, state.meta.turn);
  const hypothetical = snapshot(state, city);
  let D = 0;
  let F = 0;
  for (const source of pressureContributions(hypothetical, ctx, city)) {
    if (source.city !== city.id && !isExplored(state, civ, state.cities[source.city]!.tile))
      continue;
    if (source.civ === civ) D += source.amount;
    else if (!isAllied(state, civ, source.civ)) F += source.amount;
  }
  const bonus = (
    ctx.providedEffects?.(hypothetical, ctx, { kind: 'city', city: city.id }) ?? []
  ).reduce(
    (sum, { effect }) =>
      effect.kind === 'loyalty.flat' &&
      effect.scope === 'allCities' &&
      !effect.when.length &&
      typeof effect.params.amount === 'number'
        ? sum + effect.params.amount
        : sum,
    0,
  );
  const change = 10 * netPressure(ctx, D, F) + bonus;
  const band = change >= 0 ? 'stable' : change <= loy.LOYALTY_BAND_UNSAFE! ? 'unsafe' : 'declining';
  return { D, F, change, band } as const;
}

export function captureLoyaltyPreview(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  id: CityId,
  captor: CivId,
) {
  const city = state.cities[id];
  if (!city || state.civs[captor]?.kind !== 'major') return null;
  const pending = city.captureChoice?.captor === captor;
  const how = city.founder === captor ? 'returned' : 'captured';
  const constants = ctx.rules.constants.CITY;
  const subject: City = pending
    ? city
    : {
        ...city,
        owner: captor,
        acquired: { how, turn: state.meta.turn, from: city.owner },
        population: Math.max(
          constants?.CAPTURE_POP_MIN ?? 1,
          pctOf(city.population, constants?.CAPTURE_POP_KEEP_PERCENT ?? 75),
        ),
      };
  const start = pending
    ? state.loyalty.cities[id]!.value
    : transferLoyaltyStart(state, ctx.rules, city, captor, how);
  const hypothetical = pending ? state : snapshot(state, subject);
  const previousOwnerKeepsCity = pending
    ? undefined
    : Object.values(state.cities).some((other) => other.id !== id && other.owner === city.owner);
  const changeGarrisoned = majorChange(hypothetical, ctx, subject, {
    garrisoned: true,
    previousOwnerKeepsCity,
    viewer: captor,
  }).total;
  const changeUngarrisoned = majorChange(hypothetical, ctx, subject, {
    garrisoned: false,
    previousOwnerKeepsCity,
    viewer: captor,
  }).total;
  const originalCapital = state.civs.some(
    (civ) => civ.kind === 'major' && civ.originalCapital === id,
  );
  return {
    start,
    changeGarrisoned,
    changeUngarrisoned,
    turnsToRevoltUngarrisoned: turnsToZero(start, changeUngarrisoned, originalCapital),
  };
}

export function freeCityJoinPreview(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  to: CivId,
) {
  const subject: City = {
    ...city,
    owner: to,
    acquired: { how: 'joined', turn: state.meta.turn, from: city.owner },
  };
  return majorChange(snapshot(state, subject), ctx, subject, { garrisoned: false, viewer: to });
}

export function loyaltyLens(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: CivId,
  withTiles: boolean,
) {
  const explored = (tile: TileIndex) => isExplored(state, viewer, tile);
  const records = Object.values(state.cities)
    .filter((city) => explored(city.tile) && state.loyalty.cities[city.id])
    .sort((a, b) => a.id - b.id);
  const arrows: { from: CityId; to: CityId; owner: CivId; amount: number; foreign: boolean }[] = [];
  const cities = records.flatMap((city) => {
    const major = loyaltyOf(state, ctx, city.id);
    const free = freeCityStatus(state, ctx, city.id);
    const status = major ?? free;
    if (!status) return [];
    for (const source of pressureContributions(state, ctx, city)
      .filter(
        ({ city: id, civ }) =>
          id !== city.id &&
          explored(state.cities[id]!.tile) &&
          (major ? !isAllied(state, city.owner, civ) : civ === free?.target),
      )
      .sort((a, b) => b.amount - a.amount || a.city - b.city)
      .slice(0, ctx.rules.constants.LOY!.LOYALTY_LENS_SOURCES!)) {
      arrows.push({
        from: source.city,
        to: city.id,
        owner: source.civ,
        amount: source.amount,
        foreign: source.civ !== city.owner,
      });
    }
    return [
      {
        city: city.id,
        owner: city.owner,
        freeCity: !!free,
        value: status.value / 10,
        change: status.change.total / 10,
        level: major?.level ?? null,
        turnsToRevolt: major?.turnsToRevolt ?? null,
        turnsToJoin: free?.turnsToJoin ?? null,
        target: free?.target ?? null,
        protected: major?.protected ?? false,
        occupied: major?.occupied ?? false,
      },
    ];
  });
  const tiles = withTiles
    ? state.map.tiles.flatMap((_, tile) => {
        if (
          !explored(tile) ||
          !records.some(
            (city) =>
              state.civs[city.owner]?.kind === 'major' &&
              cityDistance(state, tile, city.tile) <=
                ctx.rules.constants.LOY!.LOYALTY_PRESSURE_RANGE!,
          )
        )
          return [];
        if (!foundingPreview(state, ctx, viewer, tile, (at) => fogState(state, ctx, viewer, at)).ok)
          return [];
        const { change, band } = foundingLoyalty(state, ctx, viewer, tile);
        return [{ tile, change: change / 10, band }];
      })
    : null;
  return { cities, arrows, tiles };
}

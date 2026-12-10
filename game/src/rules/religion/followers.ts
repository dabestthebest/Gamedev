import { compareString } from '#core/sort.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CityId, CivId, ReligionId } from '#rules/state/ids.ts';
import type { ReligionEventPayloads } from './events.ts';

export function createCityReligion(state: GameState, ctx: RulesContext<Ruleset>, city: CityId) {
  const population = state.cities[city]!.population;
  state.religion.cities[city] ??= {
    pressure: { none: ctx.rules.constants.REL!.NEW_CITY_PRESSURE_PER_POP! * population },
    followers: { none: population },
    majority: null,
    inquisitionReadyTurn: null,
    immuneUntil: null,
  };
  return state.religion.cities[city]!;
}

export function distributeFollowers(
  pressure: Readonly<Record<string, number>>,
  population: number,
) {
  const entries = Object.entries(pressure);
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0);
  if (total === 0) return { none: population };
  const shares = entries.map(([id, amount]) => ({
    id,
    amount,
    count: Math.floor((population * amount) / total),
    remainder: (population * amount) % total,
  }));
  shares.sort(
    (a, b) =>
      b.remainder - a.remainder ||
      b.amount - a.amount ||
      Number(b.id === 'none') - Number(a.id === 'none') ||
      compareString(a.id, b.id),
  );
  const missing = population - shares.reduce((sum, { count }) => sum + count, 0);
  return Object.fromEntries(
    shares.map(({ id, count }, index) => [id, count + Number(index < missing)]),
  );
}

export const majority = (state: Readonly<GameState>, city: CityId) =>
  state.religion.cities[city]?.majority ?? null;

export function majorityOf(followers: Readonly<Record<string, number>>, population: number) {
  return (
    (Object.entries(followers).find(
      ([id, count]) => id !== 'none' && count * 2 > population,
    )?.[0] as ReligionId | undefined) ?? null
  );
}

export function recomputeFollowers(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: CityId,
  cause: ReligionEventPayloads['CityConverted']['cause'],
  by: CivId | null = null,
  population = state.cities[city]!.population,
) {
  const record = createCityReligion(state, ctx, city);
  const from = record.majority;
  record.followers = distributeFollowers(record.pressure, population);
  const to = majorityOf(record.followers, population);
  record.majority = to;
  if (from === to) return;
  const { tile, owner } = state.cities[city]!;
  ctx.emit(
    { type: 'CityConverted', city, from, to, cause, by },
    { tiles: [tile], civs: by === null ? [owner] : [owner, by], global: false },
  );
}

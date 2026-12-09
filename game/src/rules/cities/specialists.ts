import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import type { City } from '#rules/state/types.ts';
import { unitSlot } from '#rules/units/placement.ts';

export function activeDistricts(state: Readonly<GameState>, rules: Ruleset, city: City) {
  return Object.values(state.districts.byTile).filter(
    (district) =>
      district.city === city.id &&
      district.complete &&
      !district.pillaged &&
      !Object.values(state.units).some(
        (unit) =>
          unit.tile === district.tile &&
          unit.owner !== city.owner &&
          ['military', 'ship'].includes(unitSlot(rules, unit.type)) &&
          (state.civs[unit.owner]?.kind === 'barbarian' ||
            state.civs[unit.owner]?.kind === 'freeCities' ||
            state.diplomacy.pairs[
              `${Math.min(unit.owner, city.owner)}:${Math.max(unit.owner, city.owner)}`
            ]?.status === 'war'),
      ),
  );
}

export function activeBuildings(state: Readonly<GameState>, rules: Ruleset, city: City) {
  return activeDistricts(state, rules, city).flatMap(({ buildings }) =>
    buildings.filter(({ pillaged }) => !pillaged),
  );
}

function slots(rules: Ruleset, district: ReturnType<typeof activeDistricts>[number]) {
  const capacity = district.buildings.reduce((total, { id, pillaged }) => {
    const n = rules.records[id]?.specialistSlots;
    return !pillaged && typeof n === 'number' ? total + n : total;
  }, 0);
  return Math.min(rules.constants.CITY?.SPECIALIST_SLOTS_MAX ?? 3, capacity);
}

export function specialistOptions(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
) {
  return activeDistricts(state, ctx.rules, city)
    .map((district) => ({ tile: district.tile, slots: slots(ctx.rules, district) }))
    .filter((district) => district.slots > 0);
}

export function specialistYield(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  tile: number,
  kind: string,
) {
  const district = state.districts.byTile[tile];
  if (!district) return 0;
  const row = ctx.rules.records[district.type];
  const type = typeof row?.replaces === 'string' ? row.replaces : district.type;
  const base =
    (ctx.rules.records[type]?.specialistYield as Record<string, number> | undefined)?.[kind] ?? 0;
  return activeBuildings(state, ctx.rules, city).reduce((total, { id }) => {
    const effects = (ctx.rules.records[id]?.effects ?? []) as Effect[];
    return (
      total +
      effects.reduce(
        (sum, effect) =>
          effect.kind === 'specialist.yield' &&
          effect.params.district === type &&
          effect.params.yield === kind &&
          typeof effect.params.amount === 'number' &&
          effect.when.length === 0
            ? sum + effect.params.amount
            : sum,
        0,
      )
    );
  }, base);
}

export const setSpecialists: CommandHandler<CommandOf<'SetSpecialists'>, Ruleset> = {
  validate(state, { city: id, district, count }, ctx) {
    const city = state.cities[id]!;
    const max =
      specialistOptions(state, ctx, city).find(({ tile }) => tile === district)?.slots ?? 0;
    const locked = city.specialistLocks.includes(district);
    if (
      state.districts.byTile[district]?.city !== city.id ||
      !Number.isInteger(count) ||
      (count === -1 ? !locked : count < 0 || count > max)
    )
      return { ok: false, reason: 'ERR_CITY_SPECIALIST_INVALID', params: {} };
    const used =
      city.locked.length +
      city.specialistLocks.reduce(
        (sum, tile) => sum + (tile === district ? 0 : (city.specialists[tile] ?? 0)),
        0,
      );
    return count <= 0 || used + count <= city.population
      ? { ok: true }
      : { ok: false, reason: 'ERR_CITY_NO_FREE_CITIZEN', params: {} };
  },
  apply(state, { city: id, district, count }) {
    const city = state.cities[id]!;
    if (count === -1)
      city.specialistLocks = city.specialistLocks.filter((tile) => tile !== district);
    else {
      city.specialists[district] = count;
      if (!city.specialistLocks.includes(district)) city.specialistLocks.push(district);
      city.specialistLocks.sort((a, b) => a - b);
    }
  },
  legal(state, civ, ctx) {
    return Object.values(state.cities)
      .filter(({ owner }) => owner === civ)
      .flatMap((city) =>
        Object.values(state.districts.byTile)
          .filter((district) => district.city === city.id)
          .map(({ tile }) => tile)
          .flatMap((district) => {
            const option = specialistOptions(state, ctx, city).find(
              ({ tile }) => tile === district,
            );
            return Array.from(
              { length: (option?.slots ?? 0) + 2 },
              (_, index): CommandOf<'SetSpecialists'> => ({
                type: 'SetSpecialists',
                civ,
                city: city.id,
                district,
                count: index - 1,
              }),
            );
          }),
      );
  },
};

import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { baseDistrictType, districtActive } from '#rules/districts/selectors.ts';
import type { EffectProvider, EffectSource } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { allocateId } from '#rules/state/allocate.ts';
import type { BuildingId, CityId, GreatPersonId } from '#rules/state/ids.ts';
import { hasRuleset } from './effects.ts';
import { cultureAudience } from './policies.ts';

export function greatWorksIn(state: Readonly<GameState>, city: CityId) {
  return Object.values(state.culture.greatWorks).filter((work) => work.city === city);
}

export function greatWorkCapacity(rules: Ruleset, building: BuildingId) {
  const slots = rules.records[building]?.greatWorkSlots;
  return Array.isArray(slots) ? slots.length : 0;
}

export function slotsIn(state: Readonly<GameState>, rules: Ruleset, city: CityId) {
  const works = greatWorksIn(state, city);
  return Object.values(state.districts.byTile)
    .filter((district) => district.city === city && district.complete)
    .flatMap((district) =>
      district.buildings.flatMap(({ id, pillaged }) => {
        const slots = greatWorkCapacity(rules, id);
        return slots
          ? [
              {
                building: id,
                slots,
                works: works.filter((work) => work.building === id),
                active: !pillaged && districtActive(state, rules, district),
              },
            ]
          : [];
      }),
    )
    .sort(
      (a, b) =>
        Number(rules.records[a.building]?.tier) - Number(rules.records[b.building]?.tier) ||
        (a.building < b.building ? -1 : Number(a.building !== b.building)),
    );
}

export function greatWorkSlotFor(state: Readonly<GameState>, rules: Ruleset, city: CityId) {
  return (
    slotsIn(state, rules, city).find(({ active, works, slots }) => active && works.length < slots)
      ?.building ?? null
  );
}

export function createGreatWork(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: CityId,
  source: EffectSource,
) {
  const { rules } = ctx;
  const owner = state.cities[city]?.owner;
  if (
    owner === undefined ||
    source.kind !== 'greatPerson' ||
    !source.id.startsWith('person.') ||
    typeof rules.records[source.id]?.greatWorkCulture !== 'number'
  )
    return;
  const building = greatWorkSlotFor(state, rules, city);
  if (!building) return;
  const theater = Object.values(state.districts.byTile).find(
    (district) =>
      district.city === city &&
      baseDistrictType(rules, district.type) === 'dist.theater_square' &&
      district.buildings.some(({ id }) => id === building),
  );
  if (!theater) return;
  const id = allocateId(state.meta);
  state.culture.greatWorks[id] = {
    id,
    person: source.id as GreatPersonId,
    owner,
    city,
    tile: theater.tile,
    building,
    created: state.meta.turn,
  };
  ctx.emit({ type: 'GreatWorkCreated', work: id, civ: owner, city }, cultureAudience(state, owner));
}

export const greatWorkEffects: EffectProvider = (state, ctx, target) => {
  const { rules } = ctx;
  if (target.kind !== 'city' || !hasRuleset(rules) || !state.cities[target.city]) return [];
  return greatWorksIn(state, target.city).flatMap((work) => {
    const district = state.districts.byTile[work.tile];
    const amount = rules.records[work.person]?.greatWorkCulture;
    if (
      typeof amount !== 'number' ||
      !district ||
      district.city !== work.city ||
      !districtActive(state, rules, district) ||
      !district.buildings.some(({ id, pillaged }) => id === work.building && !pillaged)
    )
      return [];
    return [
      {
        effect: {
          kind: 'yield.flat',
          scope: 'thisCity',
          params: { yield: 'culture', amount },
          when: [],
        },
        source: { kind: 'greatWork', id: String(work.id), civ: work.owner, city: work.city },
      },
    ];
  });
};

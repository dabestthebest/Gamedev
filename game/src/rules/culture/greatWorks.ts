import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { districtActive } from '#rules/districts/selectors.ts';
import type { BuildingId, CityId } from '#rules/state/ids.ts';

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

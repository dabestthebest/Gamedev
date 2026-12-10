import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { City } from '#rules/state/types.ts';

export function evaluate(state: Readonly<GameState>, rules: Ruleset, city: City) {
  return Object.values(state.units).some((unit) => {
    if (unit.owner !== city.owner || unit.tile !== city.tile) return false;
    const row = rules.records[unit.type];
    return (
      row?.domain === 'land' &&
      ![
        'uclass.civilian',
        'uclass.religious',
        'uclass.great_person',
        'uclass.naval_melee',
        'uclass.naval_ranged',
      ].includes(String(row.class))
    );
  });
}

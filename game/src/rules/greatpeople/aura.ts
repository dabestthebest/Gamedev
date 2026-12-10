import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { hasRuleset } from '#rules/culture/effects.ts';
import type { ActiveEffect, EffectProvider } from '#rules/effects/types.ts';

export const greatPersonAura: EffectProvider = (state, { rules }, target) => {
  if (target.kind !== 'unit' || !hasRuleset(rules)) return [];
  const unit = state.units[target.unit];
  if (!unit || unit.hp <= 0 || !state.civs[unit.owner]?.alive) return [];
  const row = rules.records[unit.type];
  const cls = row?.class;
  if (!row || typeof cls !== 'string' || rules.records[cls]?.military !== true) return [];
  const domain = row.domain === 'naval' ? 'naval' : 'land';
  const era = (id: unknown) => (typeof id === 'string' ? Number(rules.records[id]?.eraIndex) : NaN);
  const unitEra = era(row.era);
  const { GP } = rules.constants;
  const axial = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  const center = axial(unit.tile);
  const ids = Object.keys(state.greatPeople.units)
    .map(Number)
    .sort((a, b) => a - b);
  for (const id of ids) {
    const aura = state.units[id];
    if (!aura || aura.hp <= 0 || aura.owner !== unit.owner) continue;
    const person = state.greatPeople.units[id]!.person;
    const personRow: Ruleset['records'][string] | undefined = rules.records[person];
    const personClass = personRow?.class;
    if (
      !personRow ||
      typeof personClass !== 'string' ||
      rules.records[personClass]?.aura !== domain
    )
      continue;
    const personEra = era(personRow.era);
    if (
      !(unitEra >= personEra && unitEra <= personEra + GP!.GP_AURA_ERA_SPAN!) ||
      hexDistance(center, axial(aura.tile)) > GP!.GP_AURA_RANGE!
    )
      continue;
    const source = { kind: 'greatPerson', id: person, civ: unit.owner, city: null } as const;
    return [
      {
        source,
        effect: {
          kind: 'combat.strength',
          scope: 'unitsInRange',
          params: { amount: GP!.GP_AURA_STRENGTH! },
          when: [],
        },
      },
      {
        source,
        effect: {
          kind: 'moves.flat',
          scope: 'unitsInRange',
          params: { amount: 4 * GP!.GP_AURA_MOVES! },
          when: unit.embarked ? [{ kind: 'self.embarked', params: {} }] : [],
        },
      },
    ] satisfies ActiveEffect[];
  }
  return [];
};

import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { InvariantError } from '#rules/state/invariants.ts';
import { protectedCity } from './change.ts';

export function checkLoyalty(state: Readonly<GameState>, ctx: RulesContext<Ruleset>) {
  const errors: InvariantError[] = [];
  const add = (code: string, id: number) =>
    errors.push({ system: 'loyalty', code, message: `Invalid loyalty state for city ${id}` });
  const { cities, barred, joinOffers, revolted } = state.loyalty;
  const loy = ctx.rules.constants.LOY!;
  for (const city of Object.values(state.cities)) {
    const owner = state.civs[city.owner];
    const required = owner?.kind === 'freeCities' || (owner?.kind === 'major' && owner.alive);
    if (required && !cities[city.id]) add('LOYALTY_RECORD', city.id);
  }
  for (const [key, { value, lastDelta }] of Object.entries(cities)) {
    const id = Number(key);
    const city = state.cities[id];
    const owner = city && state.civs[city.owner];
    if (!city || (owner?.kind !== 'freeCities' && !(owner?.kind === 'major' && owner.alive))) {
      add('LOYALTY_RECORD', id);
      continue;
    }
    const floor = protectedCity(state, city) ? loy.LOYALTY_PROTECTED_FLOOR! : 0;
    if (value % 10 !== 0 || lastDelta % 10 !== 0 || value < floor || value > loy.LOYALTY_MAX!)
      add('LOYALTY_VALUE', id);
  }
  for (const [key, to] of Object.entries(joinOffers)) {
    const id = Number(key);
    const city = state.cities[id];
    const civ = state.civs[to];
    if (
      !city ||
      state.civs[city.owner]?.kind !== 'freeCities' ||
      civ?.kind !== 'major' ||
      !civ.isHuman ||
      barred[id]?.includes(to)
    )
      add('LOYALTY_OFFER', id);
  }
  for (const [key, list] of Object.entries(barred))
    if (list.some((civ, i) => i > 0 && civ <= list[i - 1]!)) add('LOYALTY_BARRED', Number(key));
  for (const [key, { from }] of Object.entries(revolted))
    if (state.civs[from]?.kind !== 'major') add('LOYALTY_REVOLT', Number(key));
  return errors;
}

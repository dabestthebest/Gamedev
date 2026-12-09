import type { Effect } from '../types.ts';

export function apply(
  params: Effect['params'],
  unit: {
    type: string;
    replaces: unknown;
    class: unknown;
    domain: unknown;
    military: boolean;
  },
) {
  const { amount, classes, units, domain, military } = params;
  if (
    typeof amount !== 'number' ||
    (Array.isArray(classes) && !classes.some((id) => id === unit.class)) ||
    (Array.isArray(units) && !units.some((id) => id === unit.type || id === unit.replaces)) ||
    (domain !== undefined && domain !== unit.domain) ||
    (military !== undefined && military !== unit.military)
  )
    return null;
  return amount;
}

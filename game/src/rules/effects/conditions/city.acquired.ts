import type { CityAcquisition } from '#rules/state/types.ts';

export function evaluate(acquisition: CityAcquisition, allowed: readonly unknown[]) {
  return allowed.includes(acquisition.how);
}

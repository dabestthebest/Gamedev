import type { UnitTypeId } from '#rules/state/ids.ts';

export interface Params {
  unitType: UnitTypeId;
  amount: number;
}

export function apply(params: Params, unitType: UnitTypeId) {
  return params.unitType === unitType ? params.amount : null;
}

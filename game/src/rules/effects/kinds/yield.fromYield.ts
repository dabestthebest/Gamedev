import { pctOf } from '#core/fixed.ts';

export interface Params {
  pct: number;
}

export function apply({ pct }: Params, from: number) {
  return pctOf(from, pct);
}

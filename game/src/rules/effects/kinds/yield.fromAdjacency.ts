import { pctOf } from '#core/fixed.ts';

export function apply({ pct = 100 }: { pct: number | undefined }, adjacency: number) {
  return pctOf(adjacency, pct);
}

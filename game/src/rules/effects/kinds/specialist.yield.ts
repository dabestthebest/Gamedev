export interface Params {
  district: string;
  yield: string;
  amount: number;
}

export function apply(params: Params, district: string, base: string, yieldKind: string) {
  return params.yield === yieldKind &&
    (params.district === 'any' || params.district === district || params.district === base)
    ? params.amount
    : 0;
}

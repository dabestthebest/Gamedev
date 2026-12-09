export interface Params {
  district: string;
  amount: number;
}

export function apply(params: Params, district: string, base: string) {
  return params.district === district || params.district === base ? params.amount : null;
}

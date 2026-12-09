export interface Params {
  amount: number;
  per: number;
}

export function apply({ amount, per }: Params, population: number) {
  return Math.floor(population / per) * amount;
}

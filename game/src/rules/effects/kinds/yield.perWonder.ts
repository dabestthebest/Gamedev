export interface Params {
  amount: number;
}

export function apply({ amount }: Params, completedWonders: number) {
  return amount * completedWonders;
}

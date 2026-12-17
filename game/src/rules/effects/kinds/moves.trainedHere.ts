export function apply(params: { domain: string; amount: number }, domain: unknown) {
  return params.domain === domain ? params.amount : 0;
}

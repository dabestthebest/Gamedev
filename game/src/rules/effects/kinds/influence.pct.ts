export function apply(subtotal: number, pct: number) {
  return Math.floor((subtotal * pct) / 100);
}

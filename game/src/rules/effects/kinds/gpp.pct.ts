export function apply(subtotal: number, percent: number) {
  return Math.floor((subtotal * (100 + percent)) / 100);
}

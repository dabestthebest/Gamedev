export function compareNumber(a: number, b: number): number {
  return a - b;
}

export function compareString(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function sortedKeys(obj: object, order: 'numeric' | 'string' = 'string'): string[] {
  return Object.keys(obj).sort(
    order === 'numeric' ? (a, b) => compareNumber(Number(a), Number(b)) : compareString,
  );
}

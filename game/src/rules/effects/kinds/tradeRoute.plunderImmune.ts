export function apply(where: unknown, ownTerritory: boolean) {
  return where !== 'ownTerritory' || ownTerritory;
}

export function evaluate(params: { building: string }, activeBuildings: readonly string[]) {
  return activeBuildings.includes(params.building);
}

export function evaluate(params: { district: string }, activeDistrictTypes: readonly string[]) {
  return activeDistrictTypes.includes(params.district);
}

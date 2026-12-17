export function evaluate(
  landmass: number,
  home: number | undefined,
  size: number,
  minimum: number,
) {
  return home !== undefined && landmass > 0 && landmass !== home && size >= minimum;
}

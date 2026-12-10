export function apply(
  item: string,
  district: string | null,
  items: readonly string[],
  districts: readonly string[],
) {
  return items.includes(item) || (district !== null && districts.includes(district));
}

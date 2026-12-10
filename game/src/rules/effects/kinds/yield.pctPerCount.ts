export function apply(each: number, max: number, count: number) {
  return max === 0 ? each * count : Math.min(max, each * count);
}

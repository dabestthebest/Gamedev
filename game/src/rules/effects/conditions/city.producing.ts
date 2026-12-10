export function evaluate(classes: readonly unknown[], current: string | null) {
  return current !== null && classes.includes(current);
}

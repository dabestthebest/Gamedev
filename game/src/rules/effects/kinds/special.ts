export interface Params {
  handler: string;
}

export function apply({ handler }: Params, expected: string) {
  return handler === expected;
}

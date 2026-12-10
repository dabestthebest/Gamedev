export function apply(params: Readonly<Record<string, unknown>>, kind: string) {
  return params.kind === kind;
}

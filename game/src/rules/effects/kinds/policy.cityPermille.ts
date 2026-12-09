export interface Params {
  permille: number;
}

export function apply(params: Params) {
  return params.permille;
}

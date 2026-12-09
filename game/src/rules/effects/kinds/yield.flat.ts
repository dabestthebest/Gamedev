export interface Params {
  yield: 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';
  amount: number;
}

export function apply(params: Params, yieldType: Params['yield']) {
  return params.yield === yieldType ? params.amount : null;
}

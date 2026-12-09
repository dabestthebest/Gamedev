export interface Params {
  amount: number;
  per?: 'route' | 'destSpecialtyDistrict';
}

export function apply({ amount, per }: Params, specialties: number) {
  return amount * (per === 'destSpecialtyDistrict' ? specialties : 1);
}

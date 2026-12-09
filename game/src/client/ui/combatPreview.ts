import type { Command } from '#rules/api.ts';

export type UnitAttack = Extract<Command, { type: 'MeleeAttack' | 'RangedAttack' }>;

export function unitAttacks(legal: readonly Command[], unit: number | null): UnitAttack[] {
  return legal.filter(
    (action): action is UnitAttack =>
      (action.type === 'MeleeAttack' || action.type === 'RangedAttack') && action.unit === unit,
  );
}

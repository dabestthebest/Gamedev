import type { Civ } from '#rules/state/types.ts';

export function evaluate(is: unknown, opponent: Pick<Civ, 'kind'> | undefined) {
  return is === 'barbarian' && opponent?.kind === 'barbarian';
}

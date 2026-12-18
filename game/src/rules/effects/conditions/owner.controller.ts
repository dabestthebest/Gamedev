import type { Civ } from '#rules/state/types.ts';

export function evaluate(is: unknown, owner: Pick<Civ, 'kind' | 'isHuman'> | undefined) {
  return owner?.kind === 'major' && is === (owner.isHuman ? 'human' : 'ai');
}

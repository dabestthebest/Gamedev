import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from './types.ts';

export function difficultyRow(
  state: Pick<GameState, 'meta'>,
  { rules }: Pick<RulesContext<Pick<Ruleset, 'difficulties'>>, 'rules'>,
) {
  const id = state.meta.setup.difficulty;
  const row = rules.difficulties[id];
  if (!row) throw new Error(`Unknown difficulty: ${id}`);
  return row;
}

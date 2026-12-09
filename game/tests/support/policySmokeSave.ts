import { createSave } from '#host/persistence/save.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function policySmokeSave() {
  const { state } = makeState(['g.g.g.'], { rules: loadRuleset() });
  state.culture.civs[0] = {
    culture: 0,
    lifetime: 0,
    freePolicies: 1,
    policies: [],
    treesCompleted: [],
  };
  return createSave(
    state,
    { name: 'Policy smoke', gameId: 'policy-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

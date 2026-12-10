import { createSave } from '#host/persistence/save.ts';
import { initialEra } from '#rules/eras/ages.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function dedicationSmokeSave() {
  const rules = loadRuleset();
  const { state } = makeState(['g.g.g.'], { rules });
  state.eras.world = 'era.classical';
  state.eras.civs[0] = {
    ...initialEra(rules),
    age: 'heroic',
    dedicationChoice: 2,
    lastTally: { districts: 6, eurekas: 4, routes: 0, kills: 2, captures: 1 },
  };
  return createSave(
    state,
    { name: 'Dedication smoke', gameId: 'dedication-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

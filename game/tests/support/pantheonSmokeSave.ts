import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function pantheonSmokeSave() {
  const { state, ctx, units } = makeState(['gSg.g.'], {
    rules: loadRuleset(),
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const founded = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  if (!founded.ok) throw new Error(founded.reason);
  state.civs[0]!.faith = 205;
  state.religion.pantheons[1] = 'bel.divine_spark';
  return createSave(
    state,
    { name: 'Pantheon smoke', gameId: 'pantheon-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

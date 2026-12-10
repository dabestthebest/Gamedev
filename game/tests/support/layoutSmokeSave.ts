import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function layoutSmokeSave() {
  const { state, ctx, units } = makeState(['g.g.g.', ' gSgAg.', 'g.g.gW'], {
    rules: loadRuleset(),
    units: { S: { owner: 0, type: 'unit.settler' }, W: { owner: 0, type: 'unit.warrior' } },
  });
  if (!applyCommand(state, { type: 'FoundCity', unit: units.S!, civ: 0 }, ctx).ok)
    throw new Error('Could not found the layout smoke city');
  state.tech.civs[0] = {
    known: ['tech.writing'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  return createSave(
    state,
    { name: 'Layout smoke', gameId: 'layout-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

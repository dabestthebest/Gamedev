import { createSave } from '#host/persistence/save.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export async function combatSmokeSave() {
  const land = 'g.'.repeat(12);
  const { state } = makeState([land, ' g.gAgB' + 'g.'.repeat(7) + 'gZg.', land, ' ' + land], {
    seed: 'combat-smoke',
    rules: loadRuleset(),
    units: {
      A: [
        { owner: 0, type: 'unit.settler' },
        { owner: 0, type: 'unit.warrior' },
      ],
      B: { owner: 3, type: 'unit.warrior', hp: 4 },
      Z: [
        { owner: 1, type: 'unit.settler' },
        { owner: 1, type: 'unit.warrior' },
      ],
    },
  });
  return createSave(
    state,
    { name: 'Combat smoke', gameId: 'combat-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

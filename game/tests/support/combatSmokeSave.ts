import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export async function combatSmokeSave(walled = false) {
  const land = 'g.'.repeat(12);
  const { state, ctx } = makeState([land, ' g.gAgB' + 'g.'.repeat(7) + 'gZg.', land, ' ' + land], {
    seed: 'combat-smoke',
    rules: loadRuleset(),
    units: {
      A: [
        { owner: 0, type: 'unit.settler' },
        { owner: 0, type: 'unit.warrior' },
      ],
      B: { owner: 3, type: 'unit.warrior', hp: walled ? 100 : 4 },
      Z: [
        { owner: 1, type: 'unit.settler' },
        { owner: 1, type: 'unit.warrior' },
      ],
    },
  });
  if (walled) {
    const settler = Object.values(state.units).find(
      ({ owner, type }) => owner === 0 && type === 'unit.settler',
    )!;
    if (!applyCommand(state, { type: 'FoundCity', civ: 0, unit: settler.id }, ctx).ok) {
      throw new Error('Could not found the combat smoke city');
    }
    state.cities[state.civs[0]!.capital!]!.wallHp = 75;
    state.culture.civs[0] = {
      culture: 0,
      lifetime: 0,
      freePolicies: 1,
      policies: [],
      treesCompleted: [],
    };
  }
  return createSave(
    state,
    { name: 'Combat smoke', gameId: 'combat-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

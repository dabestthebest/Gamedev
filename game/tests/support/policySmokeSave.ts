import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function policySmokeSave(mode?: 'humanism') {
  const { state, ctx, units, tiles } = makeState(mode ? ['gSgAg.'] : ['g.g.g.'], {
    rules: loadRuleset(),
    units: mode ? { S: { owner: 0, type: 'unit.settler' } } : {},
  });
  state.culture.civs[0] = {
    culture: 0,
    lifetime: 0,
    freePolicies: 1,
    policies: [],
    treesCompleted: [],
  };
  if (mode) {
    if (!applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok)
      throw new Error('Could not found the policy smoke city');
    state.culture.civs[0]!.policies = ['pol.honor_opener', 'pol.rationalism_opener'];
    state.tech.civs[0] = {
      known: ['tech.printing_press'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      lastScience: 0,
      lifetime: 0,
      futureTechs: 0,
    };
    const tile = tiles.A!;
    state.districts.byTile[tile] = {
      tile,
      city: state.civs[0]!.capital!,
      type: 'dist.campus',
      builtAs: 'dist.campus',
      complete: true,
      progress: 0,
      cost: 0,
      hp: 0,
      strikeTurn: null,
      pillaged: false,
      buildings: [],
    };
  }
  return createSave(
    state,
    { name: 'Policy smoke', gameId: 'policy-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

import { createSave } from '#host/persistence/save.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function villageSmokeSave() {
  const { state, tiles, units } = makeState(['gVg.g.'], {
    rules: loadRuleset(),
    units: { V: { owner: 0, type: 'unit.warrior' } },
  });
  state.world.lastVillageReward[0] = 'reward.experience';
  state.world.villageOffers[0] = {
    tile: tiles.V!,
    unit: units.V!,
    options: ['reward.gold', 'reward.culture'],
  };
  return createSave(
    state,
    { name: 'Village smoke', gameId: 'village-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

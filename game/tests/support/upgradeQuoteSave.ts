import { createSave } from '#host/persistence/save.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from '#tests/support/makeState.ts';

export function upgradeQuoteSave() {
  const { state, ctx, tiles, units } = makeState(['gAgBgC'], {
    rules: loadRuleset(),
    units: { A: { owner: 0, type: 'unit.line_infantry' }, B: { owner: 0, type: 'unit.catapult' } },
  });
  state.tech.civs[0] = {
    known: ['tech.machinery', 'tech.metallurgy', 'tech.replaceable_parts'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  state.meta.strategicSlotsPerSource = 1;
  state.civs[0]!.gold = 30000;
  state.units[units.A!]!.xp = 10;
  for (const key of ['A', 'B', 'C']) state.map.tiles[tiles[key]!]!.owner = 0;
  Object.assign(state.map.tiles[tiles.C!]!, { resource: 'res.niter', improvement: 'imp.mine' });
  initialVisibility(state, ctx);
  return createSave(
    state,
    { name: 'Upgrade quote', gameId: 'upgrade-quote', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

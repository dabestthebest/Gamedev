import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function wonderSmokeSave() {
  const { state, ctx, units, tiles } = makeState(['gSdAdBg.g.'], {
    rules: loadRuleset(),
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const found = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  if (!found.ok) throw new Error(found.reason);
  const city = state.civs[0]!.capital!;
  const a = tiles.A!;
  Object.assign(state.map.tiles[tiles.B!]!, { owner: 0, city });
  state.tech.civs[0] = {
    known: ['tech.mining', 'tech.masonry'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const queued = applyCommand(
    state,
    {
      type: 'SetQueue',
      civ: 0,
      city,
      repeat: false,
      items: [{ kind: 'wonder', id: 'won.pyramids', tile: a }],
    },
    ctx,
  );
  if (!queued.ok) throw new Error(queued.reason);
  state.wonders.sites[a]!.progress = 120;
  return createSave(
    state,
    {
      name: 'Wonder production smoke',
      gameId: 'wonder-production-smoke',
      buildId: 'test',
      playSeconds: 0,
    },
    'quick',
  );
}

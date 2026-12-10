import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function layoutSmokeSave(
  mode?: 'placement' | 'repairs' | 'queued-repairs' | 'strike-ready' | 'strike-used',
) {
  const strike = mode === 'strike-ready' || mode === 'strike-used';
  const { state, ctx, units, tiles } = makeState(['g.g.g.', ' gSgAg.', 'g.g.gW'], {
    rules: loadRuleset(),
    units: {
      S: { owner: 0, type: 'unit.settler' },
      W: { owner: strike ? 3 : 0, type: 'unit.warrior' },
    },
    gold: { 0: mode === 'placement' ? 20 : 0 },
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
  if (mode === 'repairs' || mode === 'queued-repairs') {
    const tile = tiles.A!;
    const city = state.civs[0]!.capital!;
    state.districts.byTile[tile] = {
      tile,
      city,
      type: 'dist.entertainment_complex',
      builtAs: 'dist.entertainment_complex',
      complete: true,
      progress: 750,
      cost: 750,
      hp: 0,
      strikeTurn: null,
      pillaged: true,
      buildings: [{ id: 'bld.arena', builtAs: 'bld.arena', pillaged: true, turn: 1 }],
    };
    if (mode === 'queued-repairs')
      state.cities[city]!.queue = [
        { kind: 'unit', id: 'unit.warrior' },
        { kind: 'repair', tile, building: null },
        { kind: 'repair', tile, building: 'bld.arena' },
      ];
  }
  if (mode === 'placement') {
    state.map.tiles[tiles.A!]!.feature = 'feat.rainforest';
    state.cities[state.civs[0]!.capital!]!.queue = [{ kind: 'unit', id: 'unit.warrior' }];
  }
  if (strike) {
    const tile = tiles.A!;
    const city = state.civs[0]!.capital!;
    state.cities[city]!.wallHp = 75;
    state.districts.byTile[tile] = {
      tile,
      city,
      type: 'dist.encampment',
      builtAs: 'dist.encampment',
      complete: true,
      progress: 750,
      cost: 750,
      hp: 100,
      strikeTurn: mode === 'strike-used' ? state.meta.turn : null,
      pillaged: false,
      buildings: [],
    };
  }
  return createSave(
    state,
    { name: 'Layout smoke', gameId: 'layout-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

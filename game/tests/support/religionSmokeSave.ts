import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function religionSmokeSave() {
  const { state, ctx, units, tiles } = makeState(['gSgAg.g.g.'], {
    rules: loadRuleset(),
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const result = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  if (!result.ok) throw new Error(result.reason);
  const city = state.civs[0]!.capital!;
  const tile = tiles.A!;
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    complete: true,
    cost: 540,
    progress: 540,
    hp: 100,
    pillaged: false,
    strikeTurn: null,
    buildings: [
      { id: 'bld.shrine', builtAs: 'bld.shrine', pillaged: false, turn: 0 },
      { id: 'bld.temple', builtAs: 'bld.temple', pillaged: false, turn: 0 },
    ],
  };
  state.religion.foundable = [0];
  state.religion.pantheons[0] = 'bel.fertility_rites';
  state.civs[0]!.faith = 2400;
  return createSave(
    state,
    { name: 'Religion smoke', gameId: 'religion-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

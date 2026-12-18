import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export async function autoplayVictory(withSettler = false) {
  const rules = loadRuleset();
  const { state, ctx, units, tiles } = makeState(
    [withSettler ? 'gSg.g.g.gAg.g.gXgB' : 'gAg.g.gXgB'],
    {
      rules,
      units: {
        A: { owner: 0, type: 'unit.settler' },
        B: { owner: 1, type: 'unit.settler' },
        X: { owner: 0, type: 'unit.warrior' },
        ...(withSettler ? { S: { owner: 0, type: 'unit.settler' } } : {}),
      },
    },
  );
  state.map.starts = [tiles.A!, tiles.B!];
  for (const [civ, label] of [
    [0, 'A'],
    [1, 'B'],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ === 0 ? 'player' : 'ai';
    const result = applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx);
    if (!result.ok) throw new Error(result.reason);
  }
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  Object.assign(addPair(state, pairKey(0, 1)), { status: 'war', met: 1 });
  state.units[units.X!]!.tile = tiles.X!;
  state.cities[state.civs[1]!.capital!]!.hp = 0;
  const save = await createSave(
    state,
    { name: 'Autoplay victory', buildId: 'test', gameId: 'autoplay-win', playSeconds: 0 },
    'quick',
  );
  return { state, save, rules };
}

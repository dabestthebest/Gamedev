import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function noticeJumpSmokeSave(hidden = false) {
  const { state, ctx, units, tiles } = makeState(
    ['g.'.repeat(5) + 'gSgBgC' + 'g.'.repeat(7) + 'gZ'],
    {
      rules: loadRuleset(),
      units: {
        S: { owner: 0, type: 'unit.settler' },
        B: { owner: 3, type: 'unit.warrior' },
        Z: { owner: 1, type: 'unit.settler' },
      },
    },
  );
  const result = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  if (!result.ok) throw new Error(result.reason);
  const unit = units.B!;
  const current = hidden ? tiles.Z! - 1 : tiles.C!;
  state.units[unit]!.tile = current;
  state.log.entries.push(
    { type: 'BarbarianApproaching', civ: 0, unit, tile: tiles.B!, turn: 1, seq: 100, seenBy: [0] },
    {
      type: 'GreatPersonRecruited',
      civ: 0,
      person: 'person.euclid',
      method: 'points',
      unit: null,
      turn: 1,
      seq: 101,
      seenBy: [0],
    },
  );
  return {
    save: createSave(
      state,
      { name: 'Notice jumps', gameId: 'notice-jumps', buildId: 'test', playSeconds: 0 },
      'quick',
    ),
    current,
    original: tiles.B!,
  };
}

import { createSave } from '#host/persistence/save.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialEra } from '#rules/eras/ages.ts';
import { advanceWorldEra } from '#rules/eras/world.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function eraDashboardSmokeSave(transition = false, forecast = false) {
  const { state, ctx, tiles } = makeState([`${'g.'.repeat(22)}gAgB`], {
    rules: loadRuleset(),
    turn: transition ? 40 : 35,
  });
  state.eras.civs[0] = { ...initialEra(ctx.rules), score: 24 };
  state.eras.civs[1] = initialEra(ctx.rules);
  if (!forecast) state.eras.countdown = { era: 'era.classical', startsTurn: 41 };
  state.history.moments.push(
    {
      turn: 30,
      civ: 0,
      era: 'era.ancient',
      score: 12,
      moment: 'moment.village_explored',
      tile: tiles.A!,
      subject: null,
    },
    {
      turn: 31,
      civ: 0,
      era: 'era.ancient',
      score: 12,
      moment: 'moment.camp_destroyed',
      tile: tiles.B!,
      subject: null,
    },
    {
      turn: 32,
      civ: 1,
      era: 'era.ancient',
      score: 3,
      moment: 'moment.natural_wonder_first',
      tile: tiles.B!,
      subject: null,
    },
  );
  transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      revealTiles(state, tx, 0, [tiles.A!]);
      if (transition) advanceWorldEra(state, tx);
    },
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  if (transition) state.meta.turn++;
  return createSave(
    state,
    { name: 'Era dashboard smoke', gameId: 'era-dashboard', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

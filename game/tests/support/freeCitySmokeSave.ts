import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function freeCitySmokeSave() {
  const { state, ctx, units } = makeState(['gAg.g.g.g.g.gXg.g.g.gBg.g.'], {
    seed: 'wp-113-free-city',
    rules: loadRuleset(),
    units: {
      A: { owner: 0, type: 'unit.settler' },
      X: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
    },
  });
  for (const [label, civ] of [
    ['A', 0],
    ['X', 0],
    ['B', 1],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ ? 'ai' : 'player';
    const result = applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx);
    if (!result.ok) throw new Error(result.reason);
  }
  const [capital, city, enemy] = Object.values(state.cities);
  city!.customName = 'Antium';
  enemy!.population = 12;
  state.loyalty.cities[city!.id]!.value = 50;
  const step = () =>
    transact(state, ctx, SYSTEMS, (active) => ROUND_STEPS.loyalty(state, active), {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    });
  step();
  capital!.population = 60;
  enemy!.population = 5;
  state.loyalty.cities[city!.id]!.value = 20;
  step();
  if (state.loyalty.joinOffers[city!.id] !== 0) throw new Error('Expected a Free City offer');
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  return createSave(
    state,
    { name: 'Free City smoke', gameId: 'free-city-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

import { createSave } from '#host/persistence/save.ts';
import { applyCommand, validateCommand } from '#rules/api.ts';
import { predict } from '#rules/combat/land.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function captureSmokeSave(
  captured: boolean,
  starving = false,
  overlapping = false,
  danger = false,
) {
  const { state, ctx, units, tiles } = makeState(['gAg.g.g.gBg.g.gWgC'], {
    seed: 'wp-030a-capture',
    rules: loadRuleset(),
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      C: { owner: 1, type: 'unit.settler' },
      W: { owner: 0, type: 'unit.warrior' },
      ...(danger && {
        C: [
          { owner: 1, type: 'unit.settler' },
          { owner: 1, type: 'unit.warrior' },
        ],
      }),
    },
  });
  addPair(state, pairKey(0, 1)).status = 'war';
  for (const [label, civ] of [
    ['A', 0],
    ['B', 1],
    ['C', 1],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ ? 'ai' : 'player';
    const result = applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx);
    if (!result.ok) throw new Error(result.reason);
  }
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  if (starving) {
    const colony = state.cities[state.map.tiles[tiles.A!]!.city!]!;
    colony.population = 4;
    colony.food = 0;
  }
  const city = state.cities[state.map.tiles[tiles.C!]!.city!]!;
  city.customName = 'Antium';
  city.population = 4;
  city.hp = 0;
  if (danger) state.units[units.W!]!.hp = 10;
  const attack = { type: 'MeleeAttack', civ: 0, unit: units.W!, target: city.tile } as const;
  if (!validateCommand(state, attack, ctx).ok || predict(state, ctx, attack) !== null)
    throw new Error('Expected a legal capture step without a combat forecast');
  if (captured) {
    const result = applyCommand(state, attack, ctx);
    if (!result.ok) throw new Error(result.reason);
    const end = validateCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx);
    if (end.ok || end.reason !== 'ERR_TURN_BLOCKED' || end.params.kind !== 'captureChoice')
      throw new Error('Expected capture choice to block forced End Turn');
  }
  if (overlapping)
    state.world.villageOffers[0] = {
      tile: state.units[units.W!]!.tile,
      unit: units.W!,
      options: ['reward.gold', 'reward.culture'],
    };
  return createSave(
    state,
    { name: 'Capture smoke', gameId: 'capture-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

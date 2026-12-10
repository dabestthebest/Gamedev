import { expect, test } from 'vitest';
import { planBatch } from '#host/syncAIHost.ts';
import { applyCommand, createGame, hashState, validateCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

const fixture = () => {
  const { ctx, state: template } = makeState(['g.']);
  const state = createGame(
    { ...template.meta.setup, seed: 'placement', mapSize: 'mapsize.small', cityStateCount: 2 },
    ctx,
  ).state;
  return { state, ctx };
};

test('WP-124f-AC1 WP-124f-AC3 CS-110 AI-860: a round advances through the major AI and both city-states', () => {
  const { state, ctx } = fixture();
  const turn = state.meta.turn;
  expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx).ok).toBe(true);
  const visited = [];
  while (state.meta.turn === turn && visited.length < state.civs.length) {
    const civ = state.meta.activeCiv;
    visited.push(civ);
    if (state.civs[civ]?.kind === 'cityState')
      expect(validateCommand(state, { type: 'EndTurn', civ, force: false }, ctx)).toEqual({
        ok: false,
        reason: 'ERR_TURN_BLOCKED',
        params: { kind: 'chooseProduction' },
      });
    const batch = planBatch(state, ctx.rules);
    expect(batch).toEqual(planBatch(state, ctx.rules));
    expect(batch.commands.at(-1)).toEqual({ type: 'EndTurn', civ, force: false });
    for (const command of batch.commands) expect(applyCommand(state, command, ctx).ok).toBe(true);
    expect(hashState(state)).toBe(batch.hashAfter);
  }
  expect(visited).toEqual([1, 2, 3, 4, 5]);
  expect(state.meta).toMatchObject({ turn: turn + 1, activeCiv: 0 });
  for (const id of [2, 3]) {
    const city = state.cities[state.civs[id]!.capital!]!;
    expect(city.queue).toEqual([{ kind: 'unit', id: 'unit.warrior' }]);
    expect(Object.values(state.units).filter(({ owner }) => owner === id)).toHaveLength(2);
  }
});

test.each([true, false])(
  'WP-124f-AC2 AI-860: wartime training below cap (%s) takes priority over the next walls',
  (belowCap) => {
    const { state, ctx } = fixture();
    state.meta.activeCiv = 2;
    state.meta.phase = 'ai';
    state.diplomacy.pairs['0:2']!.status = 'war';
    state.tech.civs[0]!.known.push('tech.castles', 'tech.archery');
    if (belowCap) {
      const warrior = Object.values(state.units).find(
        ({ owner, type }) => owner === 2 && type === 'unit.warrior',
      )!;
      expect(applyCommand(state, { type: 'DisbandUnit', civ: 2, unit: warrior.id }, ctx).ok).toBe(
        true,
      );
    }
    const batch = planBatch(state, ctx.rules);
    expect(batch.commands.find(({ type }) => type === 'SetQueue')).toMatchObject({
      items: [
        belowCap
          ? { kind: 'unit', id: 'unit.pikeman' }
          : { kind: 'building', id: 'bld.medieval_walls' },
      ],
    });
    expect(batch.commands.at(-1)).toEqual({ type: 'EndTurn', civ: 2, force: false });
  },
);

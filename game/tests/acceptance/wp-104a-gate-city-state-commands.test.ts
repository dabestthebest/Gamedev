import { expect, test } from 'vitest';
import { applyCommand, legalCommands } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-104a-AC1 WP-104a-AC2 CS-160: a city-state cannot execute non-unit commands outside its allowlist', () => {
  const { state, ctx } = makeState(['g.'], {
    civs: [{ kind: 'cityState', cityStateType: 'cs.kabul' }],
  });
  const before = structuredClone(state);
  expect(applyCommand(state, { type: 'SetResearch', civ: 0, queue: ['tech.mining'] }, ctx)).toEqual(
    { ok: false, reason: 'ERR_ENGINE_UNIMPLEMENTED_COMMAND', params: {} },
  );
  expect(state).toEqual(before);
  expect(legalCommands(state, 0, ctx).map(({ type }) => type)).toEqual(['EndTurn']);
});

test('WP-104a-AC3 CS-160: a major can choose research', () => {
  const { state, ctx } = makeState(['g.']);
  state.tech.civs[0] = {
    known: [],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  expect(
    applyCommand(state, { type: 'SetResearch', civ: 0, queue: ['tech.mining'] }, ctx),
  ).toMatchObject({ ok: true });
  expect(state.tech.civs[0].queue).toEqual(['tech.mining']);
});

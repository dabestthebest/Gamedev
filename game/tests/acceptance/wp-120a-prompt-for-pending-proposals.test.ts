import { expect, test } from 'vitest';
import { applyCommand, getBlockers, validateCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-120a-AC2 UI-670 DIP-710: a pending proposal is soft and force-ending rejects it', () => {
  const { state, ctx } = makeState(['g.g.']);
  const proposal = state.meta.nextId++;
  state.diplomacy.proposals[proposal] = {
    id: proposal,
    from: 1,
    to: 0,
    turn: 1,
    terms: { kind: 'peace', give: [], take: [] },
  };
  expect(getBlockers(state, 0, ctx)).toContainEqual({ kind: 'proposal', hard: false });
  expect(getBlockers(state, 1, ctx)).not.toContainEqual({ kind: 'proposal', hard: false });
  state.tech.civs[0] = {
    known: [],
    queue: ['tech.pottery'],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const end = { type: 'EndTurn', civ: 0 } as const;
  expect(validateCommand(state, { ...end, force: false }, ctx)).toMatchObject({
    reason: 'ERR_TURN_BLOCKED',
    params: { kind: 'proposal' },
  });
  const result = applyCommand(state, { ...end, force: true }, ctx);
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'ProposalAnswered', proposal, accepted: false }),
    ]),
  });
  expect(state.diplomacy.proposals[proposal]).toBeUndefined();
});

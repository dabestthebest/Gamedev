import { expect, test } from 'vitest';
import { aiView } from '#ai/view.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import { answerPromise } from '#rules/diplomacy/promises.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-122 AI-460: no-war promise belongs to the civilization that accepted it', () => {
  const { state, ctx } = makeState(['g.g.'], { turn: 60, activeCiv: 1 });
  addPair(state, '0:1').met = 1;
  settleContact(state, ctx);
  const promises = () => aiView(state, 1, ctx).strategy().rivals[0]!.promises;
  const accept = (asker: number, recipient: number) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) => answerPromise(state, tx, asker, recipient, 'promise.no_war', true),
      {
        logged: new Set(),
        depthMax: 8,
        deliver: true,
      },
    );
  accept(1, 0);
  expect(promises()).toEqual([]);
  accept(0, 1);
  expect(promises()).toEqual([{ kind: 'promise.no_war', made: 60, until: 80, state: 'active' }]);
});

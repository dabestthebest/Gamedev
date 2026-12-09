import { expect, test, vi } from 'vitest';
import { createController } from '#host/controller.ts';
import { planBatch } from '#host/syncAIHost.ts';
import { createWorkerAIHost } from '#host/workerAIHost.ts';
import { hashState } from '#rules/api.ts';
import type { GameSetup } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

const setup: GameSetup = {
  seed: '42',
  mapSize: 'mapsize.small',
  mapType: 'maptype.continents',
  difficulty: 'diff.prince',
  players: [
    { civType: 'civ.rome', human: true },
    { civType: 'civ.korea', human: false },
  ],
  cityStateCount: 0,
  barbarians: 'off',
  villages: false,
  victories: { domination: true, science: true, culture: true },
  religionLimit: 'standard',
  startQuality: 'balanced',
  flags: {},
};

test('WP-023-AC1 ARCH-520 ARCH-530: rejects a divergent batch without keeping its mutations', async () => {
  const rules = testRuleset();
  let disposed = false;
  const sync = createController(setup, rules);
  const controller = createController(setup, rules, {
    async plan(state) {
      return { ...planBatch(state, rules), hashAfter: 'different' };
    },
    dispose() {
      disposed = true;
    },
  });
  const turn = { type: 'EndTurn', civ: 0, force: true } as const;
  const result = controller.dispatchAsync(turn);
  expect(controller.dispatch(turn)).toMatchObject({ ok: false, reason: 'ERR_TURN_AI_IN_PROGRESS' });
  expect(await result).toEqual(sync.dispatch(turn));
  expect(disposed).toBe(true);
  expect(controller.errors).toEqual(['divergence: AI batch for civ 1']);
  expect(hashState(controller.state)).toBe(hashState(sync.state));
});

test('WP-023-AC1 ARCH-530: falls back when the worker fails before the first request', async () => {
  const postMessage = vi.fn();
  let failStartup: () => void = () => {};
  class FailedWorker {
    onerror?: (event: { message: string }) => void;
    postMessage = postMessage;
    terminate() {}

    constructor() {
      failStartup = () => this.onerror?.({ message: 'Worker module failed to load' });
    }
  }
  vi.stubGlobal('Worker', FailedWorker);
  try {
    const rules = testRuleset();
    const sync = createController(setup, rules);
    const controller = createController(setup, rules, createWorkerAIHost(rules));
    failStartup();
    const turn = { type: 'EndTurn', civ: 0, force: true } as const;
    const result = controller.dispatchAsync(turn);
    expect(postMessage).not.toHaveBeenCalled();
    expect(await result).toEqual(sync.dispatch(turn));
    expect(controller.errors).toEqual(['Error: Worker module failed to load']);
    expect(hashState(controller.state)).toBe(hashState(sync.state));
  } finally {
    vi.unstubAllGlobals();
  }
});

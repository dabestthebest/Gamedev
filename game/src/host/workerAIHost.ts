import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/api.ts';
import type { AIReply, AIRequest, AIBatch } from './workerProtocol.ts';

export function createWorkerAIHost(rules: Ruleset) {
  const worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
  let nextId = 0;
  let failure: Error | null = null;
  let pending: { resolve: (batch: AIBatch) => void; reject: (error: Error) => void } | null = null;
  function fail(error: Error) {
    failure ??= error;
    pending?.reject(error);
    pending = null;
  }
  worker.onmessage = ({ data }: MessageEvent<AIReply>) => {
    if (data.id !== nextId || !pending) return;
    if ('error' in data) fail(new Error(data.error));
    else {
      pending.resolve(data.batch);
      pending = null;
    }
  };
  worker.onerror = (event) => fail(new Error(event.message));
  worker.onmessageerror = () => fail(new Error('Invalid AI worker message'));
  return {
    plan(state: Readonly<GameState>) {
      if (failure) return Promise.reject(failure);
      return new Promise<AIBatch>((resolve, reject) => {
        if (pending) return reject(new Error('AI request already running'));
        pending = { resolve, reject };
        try {
          worker.postMessage({ id: ++nextId, rules, state } satisfies AIRequest);
        } catch (error) {
          fail(new Error(String(error)));
        }
      });
    },
    dispose() {
      worker.terminate();
      fail(new Error('AI worker disposed'));
    },
  };
}

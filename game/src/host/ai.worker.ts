import { planBatch } from './syncAIHost.ts';
import type { AIReply, AIRequest } from './workerProtocol.ts';

let init: Extract<AIRequest, { type: 'init' }> | undefined;
self.addEventListener('message', ({ data }: MessageEvent<AIRequest>) => {
  if (data.type === 'init') {
    init = data;
    return;
  }
  let reply: AIReply;
  try {
    if (!init) throw new Error('AI worker not initialized');
    const debug = (import.meta.env.DEV || import.meta.env.MODE === 'e2e') && init.debug;
    reply = {
      id: data.id,
      batch: planBatch(data.state, init.rules, debug ? data.autoplayCiv : undefined, debug),
    };
  } catch (error) {
    reply = { id: data.id, error: String(error) };
  }
  self.postMessage(reply);
});

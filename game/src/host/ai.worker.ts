import { planBatch } from './syncAIHost.ts';
import type { AIReply, AIRequest } from './workerProtocol.ts';

self.addEventListener('message', ({ data }: MessageEvent<AIRequest>) => {
  let reply: AIReply;
  try {
    reply = { id: data.id, batch: planBatch(data.state, data.rules) };
  } catch (error) {
    reply = { id: data.id, error: String(error) };
  }
  self.postMessage(reply);
});

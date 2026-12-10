import { suggestLayout } from './syncAIHost.ts';

export async function requestLayout(...args: Parameters<typeof suggestLayout>) {
  let worker: Worker | undefined;
  try {
    worker = new Worker(new URL('./layout.worker.ts', import.meta.url), { type: 'module' });
    return await new Promise<ReturnType<typeof suggestLayout>>((resolve, reject) => {
      worker!.onmessage = ({ data }) => resolve(data);
      worker!.onerror = reject;
      worker!.onmessageerror = reject;
      worker!.postMessage(args);
    });
  } catch {
    return suggestLayout(...args);
  } finally {
    worker?.terminate();
  }
}

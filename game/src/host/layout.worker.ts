import { suggestLayout } from './syncAIHost.ts';

self.onmessage = ({ data }: MessageEvent<Parameters<typeof suggestLayout>>) =>
  self.postMessage(suggestLayout(...data));

import type { createController } from '#host/controller.ts';
import { hashState } from '#rules/api.ts';

export const debugEnabled =
  (import.meta.env.DEV || import.meta.env.MODE === 'e2e') &&
  new URLSearchParams(location.search).get('debug') === '1';

type Controller = ReturnType<typeof createController>;

export function installGameDebug(game: Controller, autoplay: (rounds: number) => Promise<void>) {
  const api = {
    ready: true,
    getState: () => structuredClone(game.state),
    getAI: game.debugInfo,
    hash: () => hashState(game.state),
    errors: game.errors,
    exportCommandLog: () =>
      JSON.stringify(game.commandLog(import.meta.env.VITE_BUILD_ID || 'local')),
    autoplay,
  };
  const target = window as Window & { __game?: typeof api };
  target.__game = api;
  return () => {
    if (target.__game === api) delete target.__game;
  };
}

import { earned, on } from './check.ts';

export const check = on(['EffectGranted'], (_state, _ctx, event) => {
  return event.target.kind === 'civ' &&
    event.effect.kind === 'grant' &&
    Number.isSafeInteger(event.effect.params.eraScore)
    ? earned(event.target.civ)
    : [];
});

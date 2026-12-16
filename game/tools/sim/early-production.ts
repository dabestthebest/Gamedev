import type { Ruleset } from '#data/ruleset.ts';
import type { createContext } from '#rules/api.ts';

export function earlyProductionWatch(ctx: ReturnType<typeof createContext<Ruleset>>) {
  const result = { total: 0, chop: 0 };
  ctx.observeProduction = (state, civ, source, amount) => {
    if (state.meta.turn >= 60 || state.civs[civ]?.kind !== 'major') return;
    result.total += amount;
    if (source === 'chop') result.chop += amount;
  };
  return result;
}

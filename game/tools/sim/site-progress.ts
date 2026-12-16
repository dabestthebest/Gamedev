import type { createContext, GameState } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';

type Observe = NonNullable<ReturnType<typeof createContext<Ruleset>>['observeSiteProgress']>;
type Focus = GameState['ai'][number]['focus'];

export function siteProgressWatch() {
  const profiles = new Map<
    string,
    {
      focus: Focus;
      kind: 'district' | 'wonder';
      total: number;
      chop: number;
      harvest: number;
    }
  >();
  return {
    record(
      focus: Focus,
      kind: Parameters<Observe>[1],
      source: Parameters<Observe>[2],
      amount: number,
    ) {
      if (amount <= 0) return;
      const key = `${focus ?? 'none'}/${kind}`;
      const profile = profiles.get(key) ?? { focus, kind, total: 0, chop: 0, harvest: 0 };
      profile.total += amount;
      if (source !== 'other') profile[source] += amount;
      profiles.set(key, profile);
    },
    results: () => [...profiles.values()],
  };
}

import { cityYields, goldBalance, projectActive, projectProduction } from '#rules/api.ts';
import type { GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type Focus = GameState['ai'][number]['focus'];

export function economicWatch() {
  const production = new Map<Focus, { focus: Focus; total: number; district: number }>();
  const income: {
    civ: number;
    focus: Focus;
    upkeep: number;
    gold: number;
    net: number;
    beliefs: { kind: 'science' | 'culture'; amount: number; total: number }[];
  }[] = [];
  return {
    production,
    income,
    round(state: Readonly<GameState>, ctx: Context) {
      for (const { id: civ, kind, alive } of state.civs) {
        if (kind !== 'major' || !alive) continue;
        const focus = state.ai[civ]?.focus ?? null;
        const profile = production.get(focus) ?? { focus, total: 0, district: 0 };
        production.set(focus, profile);
        const totals = { science: 0, culture: 0, gold: 0 };
        for (const city of Object.values(state.cities)) {
          if (city.owner !== civ) continue;
          const yields = cityYields(state, ctx, city);
          for (const kind of ['science', 'culture', 'gold'] as const)
            totals[kind] += yields[kind].total;
          const { total } = yields.production;
          const item = city.queue[0];
          if (item?.kind === 'project' && projectActive(state, ctx.rules, city, item.id)) {
            const amount = projectProduction(state, ctx, city, item.id, total);
            profile.total += amount;
            profile.district += amount;
          } else {
            profile.total += total;
          }
        }
        if (state.meta.turn !== 150) continue;
        const effects = ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? [];
        const amounts: typeof totals = { science: 0, culture: 0, gold: 0 };
        for (const { source, effect } of effects) {
          const { amount, yield: kind } = effect.params;
          if (
            source.kind === 'belief' &&
            effect.kind === 'yield.flat' &&
            typeof amount === 'number' &&
            (kind === 'gold' || kind === 'science' || kind === 'culture')
          )
            amounts[kind] += amount;
        }
        const gold = totals.gold + amounts.gold;
        const balance = goldBalance(state, ctx, civ, { goldIncome: { [civ]: gold } });
        const upkeep = -(
          balance.parts.find(({ label }) => label === 'BD_GOLD_UNIT_UPKEEP')?.value ?? 0
        );
        income.push({
          civ,
          focus,
          gold,
          upkeep,
          net: balance.total,
          beliefs: (['science', 'culture'] as const).flatMap((kind) => {
            const belief = kind === 'science' ? 'bel.cross_cultural_dialogue' : 'bel.world_church';
            if (
              !Object.values(state.religion.religions).some(
                (religion) => religion.founder === civ && religion.beliefs.includes(belief),
              )
            )
              return [];
            return [{ kind, amount: amounts[kind], total: totals[kind] + amounts[kind] }];
          }),
        });
      }
    },
  };
}

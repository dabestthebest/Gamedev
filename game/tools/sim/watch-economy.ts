import {
  amenities,
  cityYields,
  empireCulture,
  goldBalance,
  housingMultiplier,
  projectActive,
  projectProduction,
} from '#rules/api.ts';
import type { GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type Focus = GameState['ai'][number]['focus'];

export function economicWatch() {
  const greatWorkCulture: { civ: number; amount: number; total: number }[] = [];
  const cityTurns = { total: 0, stopped: 0, slow: 0, unrest: 0 };
  const traderTurns = { total: 0, idle: 0 };
  const emptyTreasury = new Map<number, number>();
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
    greatWorkCulture,
    cityTurns,
    traderTurns,
    emptyTreasury,
    afterRound(state: Readonly<GameState>) {
      for (const { id, kind, alive, gold } of state.civs)
        if (kind === 'major' && alive && gold === 0)
          emptyTreasury.set(id, (emptyTreasury.get(id) ?? 0) + 1);
    },
    round(state: Readonly<GameState>, ctx: Context) {
      const active = new Set(Object.values(state.trade.routes).map(({ trader }) => trader));
      for (const { id, owner, type } of Object.values(state.units)) {
        if (
          type !== 'unit.trader' ||
          state.civs[owner]?.kind !== 'major' ||
          !state.civs[owner]?.alive
        )
          continue;
        traderTurns.total++;
        if (!active.has(id)) traderTurns.idle++;
      }
      for (const { id: civ, kind, alive } of state.civs) {
        if (kind !== 'major' || !alive) continue;
        const focus = state.ai[civ]?.focus ?? null;
        const profile = production.get(focus) ?? { focus, total: 0, district: 0 };
        production.set(focus, profile);
        const totals = { science: 0, culture: 0, gold: 0 };
        const sampleWorks = state.meta.turn === 150 && focus === 'culture';
        let faith = 0;
        let works = 0;
        for (const city of Object.values(state.cities)) {
          if (city.owner !== civ) continue;
          const housing = housingMultiplier(state, ctx, city);
          cityTurns.total++;
          cityTurns.slow += Number(housing === 25);
          cityTurns.stopped += Number(housing === 0);
          cityTurns.unrest += Number(amenities(state, ctx, city).unrest);
          const yields = cityYields(state, ctx, city);
          if (sampleWorks) {
            faith += yields.faith.total;
            for (const part of yields.culture.parts)
              if (part.source?.kind === 'greatWork') works += part.value;
          }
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
        if (sampleWorks)
          greatWorkCulture.push({
            civ,
            amount: works,
            total: empireCulture(state, ctx, civ, totals.culture, faith).total,
          });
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

import { agendaStance, isMet, suzerainOf } from '#rules/api.ts';
import type { GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { pct } from './measure.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type Totals = { eligibleTurns: number; nonNeutralTurns: number };
type Counts = Record<string, Totals>;

function totals(counts: Counts, agenda: string) {
  return (counts[agenda] ??= { eligibleTurns: 0, nonNeutralTurns: 0 });
}

export function agendaWatch(ctx: Context) {
  const counts: Counts = {};
  return {
    counts,
    plan(state: Readonly<GameState>, civ: number) {
      const seat = state.civs[civ];
      if (seat?.kind !== 'major' || !seat.alive || seat.isHuman || !seat.leader) return;
      const agenda = ctx.rules.records[seat.leader]?.agenda;
      if (typeof agenda !== 'string') return;
      const count = totals(counts, agenda);
      if (
        agenda === 'delianLeague' &&
        !state.civs.some(({ id, kind }) => kind === 'cityState' && suzerainOf(state, id) === civ)
      )
        return;
      const rivals = state.civs.filter(
        ({ id, alive, kind }) => id !== civ && alive && kind === 'major' && isMet(state, civ, id),
      );
      if (!rivals.length) return;
      count.eligibleTurns++;
      if (rivals.some(({ id }) => agendaStance(state, ctx, civ, id).stance !== 'neutral'))
        count.nonNeutralTurns++;
    },
  };
}

export function agendaShares(games: readonly { agendaTurns?: Counts }[]) {
  const combined: Counts = {};
  for (const { agendaTurns } of games)
    for (const [agenda, { eligibleTurns, nonNeutralTurns }] of Object.entries(agendaTurns ?? {})) {
      const count = totals(combined, agenda);
      count.eligibleTurns += eligibleTurns;
      count.nonNeutralTurns += nonNeutralTurns;
    }
  return Object.fromEntries(
    Object.keys(combined)
      .sort()
      .map((agenda) => {
        const count = combined[agenda]!;
        return [agenda, { ...count, sharePct: pct(count.nonNeutralTurns, count.eligibleTurns) }];
      }),
  );
}

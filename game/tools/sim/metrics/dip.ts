import type { Collector } from '../collectors.ts';
import { eventsOf, median, pct, row } from '../measure.ts';

export default {
  id: 'dip',
  doc: 'diplomacy.md',
  collect(
    game,
    events,
    _snapshots?: Parameters<Collector['collect']>[2],
    rules?: Parameters<Collector['collect']>[3],
  ) {
    const majors = new Set(game.majors.map(({ civ }) => civ));
    const key = (a: number, b: number) => (a < b ? `${a}/${b}` : `${b}/${a}`);
    const active = new Map<string, { turn: number; captured: boolean }>();
    const lengths: number[] = [];
    let wars = 0;
    let long = 0;
    for (const event of events) {
      if (event.type === 'WarDeclared' && majors.has(event.aggressor)) {
        for (const defender of [event.target, ...event.joined]) {
          if (!majors.has(defender)) continue;
          const pair = key(event.aggressor, defender);
          if (active.has(pair)) continue;
          active.set(pair, { turn: event.turn, captured: false });
          if (defender === event.target) wars++;
        }
      } else if (event.type === 'CityTransferred' && event.how === 'captured') {
        const war = active.get(key(event.from, event.to));
        if (war) war.captured = true;
      } else if (event.type === 'PeaceMade') {
        const pair = key(event.a, event.b);
        const war = active.get(pair);
        if (!war) continue;
        const length = event.turn - war.turn;
        lengths.push(length);
        if (length > 40 && !war.captured) long++;
        active.delete(pair);
      }
    }
    const lastTurn = game.turn - Number(game.outcome === 'timeout');
    long += [...active.values()].filter(
      ({ turn, captured }) => !captured && lastTurn - turn > 40,
    ).length;
    const rows = [
      ...(majors.size === 4
        ? [
            row('AI-started major wars', wars),
            row(
              'At least one alliance',
              Number(eventsOf(events, 'TreatySigned').some(({ kind }) => kind === 'alliance')),
            ),
          ]
        : []),
      row('Median completed major war length (turns)', median(lengths), 10, 25),
      row('Major wars over 40 turns without a capture', long, undefined, 0),
    ];
    if (game.diplomacyDecisions) {
      const majorWars = (game.wars ?? []).filter(({ kind }) => kind === 'Major');
      const { forcedWhitePeace, denouncements } = game.diplomacyDecisions;
      const value = pct(
        forcedWhitePeace.filter(({ a, b }) => majors.has(a) && majors.has(b)).length,
        majorWars.length,
      );
      const limit = rules?.constants.WATCH?.FORCED_WHITE_PEACE_LIMIT_PCT;
      const peace = row('Major wars ending in forced white peace (%)', value);
      rows.push(
        limit === undefined
          ? peace
          : {
              ...peace,
              band: `< ${limit}`,
              warning: value !== null && value >= limit,
            },
      );
      for (const { civ } of game.majors)
        for (const origin of ['hostile', 'attitudeDrop', 'plannedWar'] as const)
          rows.push(
            row(
              `Seat ${civ}: ${origin} denunciations`,
              denouncements.filter((decision) => decision.civ === civ && decision.origin === origin)
                .length,
            ),
          );
    }
    for (const turn of [50, 100, 150]) {
      const attitudes = (game.watch ?? [])
        .filter((sample) => sample.turn === turn)
        .flatMap((sample) => sample.attitudes);
      for (const band of ['hostile', 'unfriendly', 'neutral', 'friendly', 'close'])
        rows.push(
          row(
            `T${turn}: ${band} attitude share (%)`,
            pct(attitudes.filter((value) => value === band).length, attitudes.length),
          ),
        );
    }
    return rows;
  },
} satisfies Collector;

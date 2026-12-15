import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, median, pct, row } from '../measure.ts';

const idleTraderLimit = 5;

export default {
  id: 'trade',
  doc: 'trade.md',
  collect(game, events) {
    const snapshots = game.watch ?? [];
    const rows = [row('Traders plundered', eventsOf(events, 'TraderPlundered').length)];
    if (game.traderTurns) {
      const value = pct(game.traderTurns.idle, game.traderTurns.total);
      rows.push({
        metric: 'Idle Trader-turns (%)',
        value,
        band: `< ${idleTraderLimit}`,
        warning: value !== null && value >= idleTraderLimit,
      });
    }
    for (const [turn, min, max] of [
      [50, 0, 1],
      [100, 1, 5],
      [150, 8, 10],
    ] as const) {
      const atTurn = snapshots.filter((sample) => sample.turn === turn);
      rows.push(
        row(
          `T${turn}: median routes per major`,
          median(atTurn.map(({ routes }) => routes)),
          min,
          max,
        ),
      );
      if (turn === 100)
        rows.push(
          row(
            'T100: median trade share of gold income (%)',
            median(
              atTurn.flatMap(({ routeGold, gold }) => (gold > 0 ? [(100 * routeGold) / gold] : [])),
            ),
            20,
            45,
          ),
        );
      if (turn === 150) {
        const other = median(
          atTurn
            .filter(({ civ }) => game.majors[civ]?.civilization !== 'civ.england')
            .map(({ capacity }) => capacity),
        );
        const england = atTurn.find(({ civ }) => game.majors[civ]?.civilization === 'civ.england');
        if (england && other !== null)
          rows.push(
            row(
              'T150: England capacity above median non-English capacity',
              england.capacity - other,
              undefined,
              3,
            ),
          );
      }
      rows.push(
        row(
          `T${turn}: idle traders (%)`,
          pct(
            atTurn.reduce((sum, { idleTraders }) => sum + idleTraders, 0),
            atTurn.reduce((sum, { traders }) => sum + traders, 0),
          ),
        ),
      );
      if (turn >= 100)
        for (const [focus, profile] of groupBy(
          atTurn,
          ({ civ }) =>
            game.majors
              .find((seat) => seat.civ === civ)
              ?.focus.findLast(({ focusTurn }) => focusTurn <= turn)?.focus ?? 'none',
        ))
          rows.push(
            row(
              `T${turn} ${focus}: domestic share of active routes (%)`,
              pct(
                profile.reduce((sum, { domestic }) => sum + domestic, 0),
                profile.reduce((sum, { routes }) => sum + routes, 0),
              ),
              25,
              75,
            ),
          );
    }
    return rows;
  },
} satisfies Collector;

import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, median, pct, row } from '../measure.ts';
import { warWatchLabel } from '../war-watch.ts';

const idleTraderLimit = 5;

export default {
  id: 'trade',
  doc: 'trade.md',
  collect(game, events) {
    const snapshots = game.watch ?? [];
    const rows = [row('Traders plundered', eventsOf(events, 'TraderPlundered').length)];
    const majors = new Set(game.majors.map(({ civ }) => civ));
    const pair = (a: number, b: number) => (a < b ? `${a}/${b}` : `${b}/${a}`);
    const activeWars = new Map<string, { turn: number; plunders: number }>();
    const wars: { pair: string; turn: number; plunders: number }[] = [];
    for (const event of events) {
      if (event.type === 'WarDeclared' && majors.has(event.aggressor)) {
        for (const defender of [event.target, ...event.joined]) {
          if (!majors.has(defender)) continue;
          const key = pair(event.aggressor, defender);
          if (activeWars.has(key)) continue;
          const war = { pair: key, turn: event.turn, plunders: 0 };
          wars.push(war);
          activeWars.set(key, war);
        }
      } else if (event.type === 'PeaceMade') {
        activeWars.delete(pair(event.a, event.b));
      } else if (event.type === 'CivEliminated') {
        for (const key of activeWars.keys())
          if (key.split('/').includes(String(event.civ))) activeWars.delete(key);
      } else if (event.type === 'TraderPlundered') {
        const war = activeWars.get(pair(event.owner, event.by));
        if (war) war.plunders++;
      }
    }
    for (const war of wars)
      rows.push(row(`Major war ${war.pair} from T${war.turn}: Trader plunders`, war.plunders));
    for (const war of game.wars ?? [])
      if (war.kind === 'City-state')
        rows.push(row(`${warWatchLabel(war)}: Trader plunders`, war.traderPlunders));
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

import type { Collector } from '../collectors.ts';
import { eventsOf, pct, row } from '../measure.ts';

export default {
  id: 'ai',
  doc: 'ai.md',
  collect(game, events, _snapshots, rules) {
    const majors = new Set(game.majors.map(({ civ }) => civ));
    const wars = eventsOf(events, 'WarDeclared').filter(
      ({ target, aggressor }) => majors.has(target) && majors.has(aggressor),
    );
    const rows = [
      row('First major war turn', game.firstWar),
      row('Idle Settlers', game.idleSettlers),
      row('Major city captures', game.captures.length),
      row('Observed sieges', game.sieges.length),
      row(
        'Observed sieges capturing their target (%)',
        pct(game.sieges.filter(({ length }) => length !== null).length, game.sieges.length),
        40,
      ),
      row('Victory turn', game.outcome === 'victory' ? game.turn : null, 150, 200),
    ];
    for (const { civ } of game.majors) {
      rows.push(
        row(
          `Seat ${civ}: declared major wars`,
          wars.filter(({ aggressor }) => aggressor === civ).length,
        ),
      );
      const capital = eventsOf(events, 'CityFounded').find((event) => event.civ === civ)?.city;
      if (capital !== undefined)
        rows.push(
          row(
            `Seat ${civ}: first specialty district in capital turn`,
            eventsOf(events, 'DistrictCompleted').find(
              ({ city, district }) =>
                city === capital && rules?.records[district]?.specialty === true,
            )?.turn ?? null,
          ),
        );
      for (const turn of [60, 100, 150]) {
        const atTurn = game.watch?.find((sample) => sample.turn === turn && sample.civ === civ);
        rows.push(row(`Seat ${civ} T${turn}: city count`, atTurn?.cities ?? null));
      }
    }
    return rows;
  },
} satisfies Collector;

import type { Collector } from '../collectors.ts';
import { eventsOf, row } from '../measure.ts';

export default {
  id: 'map',
  doc: 'map.md',
  collect(game, events, _snapshots, rules) {
    const cities = eventsOf(events, 'CityFounded');
    const rows = [];
    for (const { civ } of game.majors) {
      const founded = cities.filter((event) => event.civ === civ);
      for (const count of [5, 7])
        rows.push(
          row(`Seat ${civ}: founding turn of city ${count}`, founded[count - 1]?.turn ?? null),
        );
    }
    if (game.mainlandBCity !== null)
      rows.push(row('Any major city on mainland B at T140', Number(game.mainlandBCity)));
    if (game.mainlandBFoundings) {
      const band = rules?.constants.BALANCE;
      rows.push(
        row(
          'First major founding turn on mainland B',
          game.mainlandBFoundings[0] ?? null,
          band?.MAINLAND_B_FIRST_CITY_MIN_TURN,
          band?.MAINLAND_B_FIRST_CITY_MAX_TURN,
        ),
        row(
          'Major cities founded on mainland B by T140',
          game.turn - Number(game.outcome === 'timeout') >= 140
            ? game.mainlandBFoundings.filter((turn) => turn <= 140).length
            : null,
        ),
      );
    }
    return rows;
  },
} satisfies Collector;

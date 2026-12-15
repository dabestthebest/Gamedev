import type { Collector } from '../collectors.ts';
import { eventsOf, row } from '../measure.ts';

export default {
  id: 'map',
  doc: 'map.md',
  collect(game, events) {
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
    return rows;
  },
} satisfies Collector;

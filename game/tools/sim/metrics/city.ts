import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, median, pct, row } from '../measure.ts';

export default {
  id: 'city',
  doc: 'cities.md',
  collect(game, events) {
    const rows = [];
    const founding = groupBy(eventsOf(events, 'CityFounded'), ({ civ }) => civ);
    const owners = new Map<number, number>();
    const purchases = new Map<number, number>();
    for (const event of events) {
      if (event.type === 'CityFounded') owners.set(event.city, event.civ);
      if (event.type === 'CityTransferred') owners.set(event.city, event.to);
      if (event.type === 'CityRemoved') owners.delete(event.city);
      if (event.type !== 'TileClaimed' || event.cause !== 'purchase') continue;
      const owner = owners.get(event.city);
      if (owner !== undefined) purchases.set(owner, (purchases.get(owner) ?? 0) + 1);
    }
    for (const { civ, metrics } of game.majors) {
      for (const [i, turn] of [17, 29, 40, 53, 62, 82].entries()) {
        const event = founding.get(civ)?.[i + 1];
        if (event)
          rows.push(row(`Seat ${civ}: city ${i + 2} founding (reference T${turn})`, event.turn));
      }
      rows.push(row(`Seat ${civ}: treasury shortfall turns`, metrics.shortfalls.length));
      rows.push(row(`Seat ${civ}: debt disbands`, metrics.debtDisbands));
      rows.push(row(`Seat ${civ}: purchased tiles`, purchases.get(civ) ?? 0));
      if (game.emptyTreasury)
        rows.push(row(`Seat ${civ}: zero-treasury turns`, game.emptyTreasury[civ] ?? 0));
    }
    const watches = (game.watch ?? []).filter(({ turn }) => [50, 100, 150, 200].includes(turn));
    for (const [turn, snapshots] of groupBy(watches, ({ turn }) => turn)) {
      const target = [4, 8, 12, 15][turn / 50 - 1]!;
      for (const { civ, warWearinessAmenitiesLost } of snapshots)
        if (warWearinessAmenitiesLost !== undefined)
          rows.push(
            row(`T${turn} seat ${civ}: amenities lost to war weariness`, warWearinessAmenitiesLost),
          );
      rows.push(
        row(
          `T${turn}: median capital population (reference ${target})`,
          median(snapshots.flatMap(({ capital }) => (capital === null ? [] : [capital]))),
        ),
      );
      const housing = snapshots.flatMap((sample) => sample.housing);
      for (const multiplier of [0, 25])
        rows.push(
          row(
            `T${turn}: cities at ${multiplier}% housing growth (%)`,
            pct(housing.filter((value) => value === multiplier).length, housing.length),
          ),
        );
      rows.push(
        row(
          `T${turn}: median amenity surplus`,
          median(snapshots.flatMap((sample) => sample.amenities)),
          0,
          3,
        ),
      );
      rows.push(
        row(
          `T${turn}: cities in unrest (%)`,
          pct(
            snapshots.reduce((sum, { unrest }) => sum + unrest, 0),
            housing.length,
          ),
          undefined,
          2,
        ),
      );
      const specialists = snapshots.flatMap((sample) => sample.specialists);
      for (const [focus, entries] of groupBy(specialists, ({ focus }) => focus))
        rows.push(
          row(
            `T${turn} ${focus}: median specialists per city`,
            median(entries.map(({ count }) => count)),
          ),
        );
    }
    rows.push(
      row(
        'Purchased tiles',
        eventsOf(events, 'TileClaimed').filter(({ cause }) => cause === 'purchase').length,
      ),
    );
    rows.push(row('Cities razed', eventsOf(events, 'CityRazed').length));
    rows.push(
      row(
        'Cities liberated',
        eventsOf(events, 'CityTransferred').filter(({ how }) => how === 'liberated').length,
      ),
    );
    const turns = game.cityTurns;
    if (turns)
      rows.push(
        row('City-turns at 0% housing growth (%)', pct(turns.stopped, turns.total)),
        row('City-turns at 25% housing growth (%)', pct(turns.slow, turns.total)),
        row('City-turns in unrest (%)', pct(turns.unrest, turns.total), undefined, 2),
      );
    return rows;
  },
} satisfies Collector;

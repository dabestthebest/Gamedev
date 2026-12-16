import type { Collector } from '../collectors.ts';
import { eventsOf, median, pct, row } from '../measure.ts';

export default {
  id: 'tile',
  doc: 'tiles-improvements.md',
  collect(game, events) {
    const chops = eventsOf(events, 'FeatureRemoved').filter(({ city }) => city !== null);
    const harvests = eventsOf(events, 'ResourceHarvested').filter(({ city }) => city !== null);
    const pillagedAt = new Map<number, number>();
    const repairTimes: number[] = [];
    for (const event of events) {
      if (event.type === 'Pillaged' && event.target === 'improvement') {
        pillagedAt.set(event.tile, event.turn);
      } else if (event.type === 'TileChanged' && event.fields.includes('improvement')) {
        pillagedAt.delete(event.tile);
      } else if (event.type === 'ImprovementRepaired') {
        const turn = pillagedAt.get(event.tile);
        if (turn !== undefined) repairTimes.push(event.turn - turn);
        pillagedAt.delete(event.tile);
      }
    }
    const rows = [
      row(
        'Improvements built',
        eventsOf(events, 'ImprovementBuilt').filter(({ unit }) => unit !== null).length,
      ),
      row('Features chopped', chops.length),
      row('Resources harvested', harvests.length),
      row(
        'Production from chops before T60',
        chops
          .filter(({ turn }) => turn < 60)
          .reduce((sum, { gained }) => sum + gained.production, 0) / 10,
      ),
      row('Improvements repaired', eventsOf(events, 'ImprovementRepaired').length),
      row('Median turns from improvement pillage to repair', median(repairTimes)),
    ];
    for (const turn of [50, 100, 150]) {
      const snapshots = (game.watch ?? []).filter((sample) => sample.turn === turn);
      rows.push(
        row(
          `T${turn}: worked tiles improved (%)`,
          pct(
            snapshots.reduce((sum, { improved }) => sum + improved, 0),
            snapshots.reduce((sum, { worked }) => sum + worked, 0),
          ),
        ),
      );
    }
    return rows;
  },
} satisfies Collector;

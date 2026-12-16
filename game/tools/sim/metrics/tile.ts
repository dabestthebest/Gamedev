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
    const censoredTimes: number[] = [];
    function censor(tile: number, turn: number) {
      const start = pillagedAt.get(tile);
      if (start !== undefined) censoredTimes.push(turn - start);
      pillagedAt.delete(tile);
    }
    for (const event of events) {
      if (event.type === 'Pillaged' && event.target === 'improvement') {
        censor(event.tile, event.turn);
        pillagedAt.set(event.tile, event.turn);
      } else if (event.type === 'TileChanged' && event.fields.includes('improvement')) {
        censor(event.tile, event.turn);
      } else if (event.type === 'ImprovementRepaired') {
        const turn = pillagedAt.get(event.tile);
        if (turn !== undefined) repairTimes.push(event.turn - turn);
        pillagedAt.delete(event.tile);
      }
    }
    const lastPlayedTurn = game.turn - Number(game.outcome === 'timeout');
    for (const tile of pillagedAt.keys()) censor(tile, lastPlayedTurn);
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
      row('Improvement pillages censored before repair', censoredTimes.length),
      row('Median observed turns for censored improvement pillages', median(censoredTimes)),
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
    for (const { civ } of game.majors)
      rows.push(
        row(
          `Seat ${civ} T60: luxury sources`,
          game.watch?.find((sample) => sample.turn === 60 && sample.civ === civ)?.luxurySources ??
            null,
        ),
      );
    return rows;
  },
} satisfies Collector;

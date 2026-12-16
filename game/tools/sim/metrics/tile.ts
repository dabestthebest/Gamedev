import type { Collector } from '../collectors.ts';
import { eventsOf, median, pct, row } from '../measure.ts';
import { lootYields, warWatchLabel } from '../war-watch.ts';

export default {
  id: 'tile',
  doc: 'tiles-improvements.md',
  collect(
    game,
    events,
    _snapshots?: Parameters<Collector['collect']>[2],
    rules?: Parameters<Collector['collect']>[3],
  ) {
    const chops = eventsOf(events, 'FeatureRemoved').filter(({ city }) => city !== null);
    const harvests = eventsOf(events, 'ResourceHarvested').filter(({ city }) => city !== null);
    const pillagedAt = new Map<number, number>();
    const repairTimes: number[] = [];
    const censoredTimes: number[] = [];
    const trained = new Map<string, number>();
    const owners = new Map<number, number>();
    const eras = new Map<number, string>();
    const majors = new Set(game.majors.map(({ civ }) => civ));
    const eraIndex = (era: string) => Number(rules?.records[era]?.eraIndex ?? 0);
    const builderBucket = (city: number, owner: number, increment = 0) => {
      if (!majors.has(owner)) return;
      const metric = `City ${city} ${eras.get(owner) ?? 'era.ancient'}: Builders trained`;
      trained.set(metric, (trained.get(metric) ?? 0) + increment);
    };
    function censor(tile: number, turn: number) {
      const start = pillagedAt.get(tile);
      if (start !== undefined) censoredTimes.push(turn - start);
      pillagedAt.delete(tile);
    }
    for (const event of events) {
      if (event.type === 'CityFounded' || event.type === 'CityTransferred') {
        const owner = event.type === 'CityFounded' ? event.civ : event.to;
        owners.set(event.city, owner);
        builderBucket(event.city, owner);
      } else if (event.type === 'CityRemoved') owners.delete(event.city);
      else if (
        event.type === 'CivEraEntered' &&
        eraIndex(event.era) > eraIndex(eras.get(event.civ) ?? 'era.ancient')
      ) {
        eras.set(event.civ, event.era);
        for (const [city, owner] of owners) if (owner === event.civ) builderBucket(city, owner);
      } else if (
        event.type === 'ItemProduced' &&
        event.item.kind === 'unit' &&
        event.item.id === 'unit.builder' &&
        event.unit !== null
      ) {
        const owner = owners.get(event.city);
        if (owner !== undefined) builderBucket(event.city, owner, 1);
      }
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
    if (game.earlyProduction)
      rows.push(
        row(
          'Share of pre-T60 major production from chops (%)',
          pct(game.earlyProduction.chop, game.earlyProduction.total),
        ),
      );
    for (const war of game.wars ?? []) {
      const label = warWatchLabel(war);
      rows.push(row(`${label}: pillage events`, war.pillages));
      for (const yieldId of lootYields)
        rows.push(row(`${label}: pillage ${yieldId} loot`, war.loot[yieldId] / 10));
    }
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
    for (const [metric, count] of trained) rows.push(row(metric, count));
    return rows;
  },
} satisfies Collector;

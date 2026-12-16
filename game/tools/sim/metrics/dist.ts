import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, median, pct, row } from '../measure.ts';

export default {
  id: 'dist',
  doc: 'districts-buildings-wonders.md',
  collect(game, events, _snapshots, rules) {
    const placed = eventsOf(events, 'DistrictPlaced');
    const completed = eventsOf(events, 'DistrictCompleted').filter(
      ({ district }) => rules?.records[district]?.specialty === true,
    );
    const adjacencies = completed.flatMap(({ adjacency }) =>
      adjacency === undefined ? [] : [adjacency],
    );
    const capitals = new Set<number>();
    const founded = new Set<number>();
    const majors = new Set(game.majors.map(({ civ }) => civ));
    const majorCities = new Set<number>();
    const districtTimes = { capital: [] as number[], other: [] as number[] };
    const specialty = new Set(completed);
    let firstMajorCompletion: number | null = null;
    for (const event of events) {
      if (event.type === 'CityFounded' && majors.has(event.civ)) {
        majorCities.add(event.city);
        if (!founded.has(event.civ)) {
          founded.add(event.civ);
          capitals.add(event.city);
        }
      } else if (event.type === 'CityTransferred' || event.type === 'CityRemoved') {
        capitals.delete(event.city);
        if (event.type === 'CityTransferred' && majors.has(event.to)) majorCities.add(event.city);
        else majorCities.delete(event.city);
      } else if (event.type === 'CapitalMoved') {
        if (event.from !== null) capitals.delete(event.from);
        capitals.add(event.to);
      } else if (
        event.type === 'DistrictCompleted' &&
        specialty.has(event) &&
        majorCities.has(event.city)
      ) {
        firstMajorCompletion ??= event.turn;
        const start = placed.findLast(
          ({ tile, district, city, seq }) =>
            tile === event.tile &&
            district === event.district &&
            city === event.city &&
            seq < event.seq,
        );
        if (start)
          districtTimes[capitals.has(event.city) ? 'capital' : 'other'].push(
            event.turn - start.turn + 1,
          );
      }
    }
    const starts = eventsOf(events, 'WonderPlaced');
    const builds = eventsOf(events, 'WonderCompleted');
    const lost = eventsOf(events, 'WonderLost');
    const lengths = builds.flatMap((event) => {
      const start = starts.findLast(
        ({ seq, wonder, city }) =>
          seq < event.seq && wonder === event.wonder && city === event.city,
      );
      return start ? [event.turn - start.turn + 1] : [];
    });
    const rows = [
      row('First specialty district completion turn', firstMajorCompletion),
      row(
        'Median specialty district build time (turns)',
        median([...districtTimes.capital, ...districtTimes.other]),
      ),
      row(
        'Median specialty district build time in capitals (turns)',
        median(districtTimes.capital),
      ),
      row(
        'Median specialty district build time in other cities (turns)',
        median(districtTimes.other),
      ),
      row(
        'Districts repaired',
        eventsOf(events, 'DistrictRepaired').filter(({ building }) => building === null).length,
      ),
      row(
        'District buildings repaired',
        eventsOf(events, 'DistrictRepaired').filter(({ building }) => building !== null).length,
      ),
      row(
        'Completed districts below 1 adjacency (%)',
        pct(adjacencies.filter((value) => value < 10).length, adjacencies.length),
      ),
      row('Median wonder build time from placement (turns)', median(lengths)),
      row('Wonders lost', lost.length),
      row(
        'Lost wonder refund (production)',
        lost.reduce((sum, { refund }) => sum + refund, 0) / 10,
      ),
      row(
        'District projects completed',
        rules
          ? eventsOf(events, 'ProjectCompleted').filter(
              ({ project }) => rules.records[project]?.kind === 'district',
            ).length
          : null,
      ),
    ];
    const unlocks = game.majors.flatMap(({ probes }) =>
      (probes ?? []).filter(({ id }) => id === 'P4'),
    );
    for (const [era, entries] of groupBy(unlocks, ({ era }) => era))
      rows.push(
        row(
          `${era}: nominal capital wonder build time at unlock, excluding chops (turns)`,
          median(entries.map(({ nominalTurns }) => nominalTurns)),
          rules?.constants.WATCH?.CAPITAL_WONDER_UNLOCK_MIN_TURNS,
          rules?.constants.WATCH?.CAPITAL_WONDER_UNLOCK_MAX_TURNS,
        ),
      );
    for (const { focus, kind, total, chop, harvest } of game.siteProgress ?? []) {
      const label = `${focus ?? 'unassigned'}: ${kind} progress`;
      rows.push(
        row(`${label} from direct chops and harvests (%)`, pct(chop + harvest, total)),
        row(`${label} from direct chops (%)`, pct(chop, total)),
        row(`${label} from direct harvests (%)`, pct(harvest, total)),
      );
    }
    for (const { civ } of game.majors)
      rows.push(
        row(`Seat ${civ}: wonders completed`, builds.filter((event) => event.civ === civ).length),
      );
    for (const turn of [100, 150, 200]) {
      const samples = (game.watch ?? []).filter((sample) => sample.turn === turn);
      const cities = samples.reduce((sum, sample) => sum + sample.cities, 0);
      rows.push(
        row(
          `T${turn}: completed specialty districts per city`,
          cities ? samples.reduce((sum, { districts }) => sum + districts, 0) / cities : null,
        ),
      );
    }
    return rows.concat(
      (game.production ?? []).map(({ focus, total, district }) =>
        row(
          `${focus ?? 'none'}: production committed to district projects (%)`,
          pct(district, total),
        ),
      ),
    );
  },
} satisfies Collector;

import type { Collector } from '../collectors.ts';
import { eventsOf, pct, row } from '../measure.ts';

export default {
  id: 'rel',
  doc: 'religion.md',
  collect(game, events, _snapshots, rules) {
    const founded = eventsOf(events, 'ReligionFounded');
    const claimedByT85 = rules
      ? eventsOf(events, 'GreatPersonRecruited').filter(
          ({ person, turn }) => turn <= 85 && rules.records[person]?.class === 'gp.great_prophet',
        ).length
      : null;
    const missionaries = eventsOf(events, 'ItemPurchased').filter(
      ({ currency, item }) =>
        currency === 'faith' && item.kind === 'unit' && item.id === 'unit.missionary',
    );
    const converts = eventsOf(events, 'CityConverted');
    const chosen = new Set<string>([
      ...founded.flatMap(({ beliefs }) => beliefs),
      ...eventsOf(events, 'ReligionEnhanced').flatMap(({ beliefs }) => beliefs),
    ]);
    const rows = [
      row('First religion founding turn', founded[0]?.turn ?? null),
      row('Religions founded by T85', founded.filter(({ turn }) => turn <= 85).length),
      row('Religion slots claimed by T85', claimedByT85),
      row(
        'City conversions after T120',
        converts.filter(({ turn, from, to }) => turn > 120 && from !== to).length,
        undefined,
        2,
      ),
      row('Missionaries bought', missionaries.length),
      row(
        'Cities flipped by Missionary actions',
        converts.filter(({ cause }) => cause === 'missionary').length,
      ),
    ];
    for (const turn of [100, 150]) {
      const atTurn = (game.watch ?? []).filter((sample) => sample.turn === turn);
      rows.push(
        row(
          `T${turn}: cities with a majority religion (%)`,
          pct(
            atTurn.reduce((sum, { majorities }) => sum + majorities, 0),
            atTurn.reduce((sum, { cities }) => sum + cities, 0),
          ),
        ),
      );
    }
    return rows.concat(
      (rules?.order.bel ?? []).flatMap((id) =>
        rules?.records[id]?.class === 'pantheon'
          ? []
          : [row(`${id}: chosen`, Number(chosen.has(id)))],
      ),
      (game.income ?? []).flatMap(({ civ, beliefs }) =>
        beliefs.map(({ kind, amount, total }) =>
          row(
            `T150 seat ${civ}: founder belief share of ${kind} (%)`,
            pct(amount, total),
            undefined,
            rules?.constants.REL?.FOUNDER_YIELD_MAX_PCT,
          ),
        ),
      ),
    );
  },
} satisfies Collector;

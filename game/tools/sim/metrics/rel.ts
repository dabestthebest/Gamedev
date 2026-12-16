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
    const purchased = new Set(missionaries.flatMap(({ unit }) => (unit === null ? [] : [unit])));
    const flipped = new Set<number>();
    for (const [i, spread] of events.entries()) {
      if (spread.type !== 'ReligionSpread' || !purchased.has(spread.unit)) continue;
      const conversion = events[i - 1];
      if (
        conversion?.type === 'CityConverted' &&
        conversion.cause === 'missionary' &&
        conversion.city === spread.city &&
        conversion.by === spread.civ &&
        conversion.turn === spread.turn &&
        conversion.to === spread.religion
      )
        flipped.add(spread.unit);
    }
    const chosen = new Set<string>([
      ...founded.flatMap(({ beliefs }) => beliefs),
      ...eventsOf(events, 'ReligionEnhanced').flatMap(({ beliefs }) => beliefs),
    ]);
    const watch = rules?.constants.WATCH;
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
        'Purchased Missionaries that flipped a city (%)',
        pct(flipped.size, purchased.size),
        rules?.constants.WATCH?.MISSIONARY_FLIP_MIN_PCT,
      ),
      row(
        'Cities flipped by Missionary actions',
        converts.filter(({ cause }) => cause === 'missionary').length,
      ),
    ];
    for (const { civ, turn, income, holySite } of game.faithIncome ?? []) {
      const [min, max] = !holySite
        ? [watch?.FAITH_NO_HOLY_SITE_MIN, watch?.FAITH_NO_HOLY_SITE_MAX]
        : turn === 60
          ? [watch?.FAITH_HOLY_SITE_T60_MIN, watch?.FAITH_HOLY_SITE_T60_MAX]
          : turn === 120
            ? [watch?.FAITH_HOLY_SITE_T120_MIN, watch?.FAITH_HOLY_SITE_T120_MAX]
            : [];
      const buildout = holySite ? 'Holy Site' : 'no Holy Site';
      const reference =
        holySite && turn === 25 && watch?.FAITH_HOLY_SITE_T25_REFERENCE !== undefined
          ? `, reference ${watch.FAITH_HOLY_SITE_T25_REFERENCE}`
          : '';
      rows.push(
        row(`T${turn} seat ${civ}: faith income (${buildout}${reference})`, income / 10, min, max),
      );
    }
    if (game.religiousPurchases) {
      const { unitReligious, inquisition } = game.religiousPurchases;
      rows.push(
        row(
          'Missionary purchases at religious discount floor (%)',
          pct(unitReligious.atFloor, unitReligious.total),
        ),
        row(
          'Inquisitions at religious discount floor (%)',
          pct(inquisition.atFloor, inquisition.total),
        ),
        row(
          'Religious purchases at discount floor (%)',
          pct(unitReligious.atFloor + inquisition.atFloor, unitReligious.total + inquisition.total),
          undefined,
          watch?.RELIGIOUS_PURCHASE_FLOOR_MAX_PCT,
        ),
      );
    }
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

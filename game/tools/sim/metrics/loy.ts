import type { Collector } from '../collectors.ts';
import { eventsOf, median, pct, row } from '../measure.ts';

export default {
  id: 'loy',
  doc: 'loyalty.md',
  collect(game, events, _snapshots, rules) {
    const revolts = eventsOf(events, 'CityRevolted');
    const captures = eventsOf(events, 'CityTransferred').filter(({ how }) => how === 'captured');
    const delays = revolts.flatMap(({ city, turn, seq, from }) => {
      const capture = captures.findLast((event) => event.city === city && event.seq < seq);
      return capture?.to === from ? [turn - capture.turn] : [];
    });
    const rows = [
      row('Median capture-to-revolt delay (turns)', median(delays), 8),
      row('Free Cities created', revolts.length),
      row('Free Cities joining an AI', eventsOf(events, 'FreeCityJoined').length),
    ];
    for (const { civ } of game.majors) {
      const losses = revolts.filter(({ from }) => from === civ);
      const retained = (game.retainedCaptures ?? []).filter((capture) => capture.civ === civ);
      const balance = rules?.constants.BALANCE;
      rows.push(
        row(
          `Seat ${civ}: garrisoned captures held after ${balance?.CAPTURE_RETENTION_TURNS ?? 'observation window'} turns (%)`,
          pct(retained.filter(({ held }) => held).length, retained.length),
          balance?.CAPTURE_RETENTION_MIN_PCT,
        ),
        row(`Seat ${civ}: revolts`, losses.length, 0, 2),
        row(
          `Seat ${civ}: revolt cascade`,
          Number(
            losses.some(
              ({ turn }, i) => losses[i + 2] !== undefined && losses[i + 2]!.turn - turn <= 20,
            ),
          ),
          undefined,
          0,
        ),
      );
    }
    return rows;
  },
} satisfies Collector;

import type { Collector } from '../collectors.ts';
import { eventsOf, pct, row } from '../measure.ts';

export default {
  id: 'pol',
  doc: 'culture-policies.md',
  collect(game, events, _snapshots, rules) {
    const policies = eventsOf(events, 'PolicyAdopted');
    const works = eventsOf(events, 'GreatWorkCreated');
    const rows = [];
    for (const { civ, metrics } of game.majors) {
      const adopted = policies.filter((event) => event.civ === civ);
      const twentieth = metrics.policy20;
      rows.push(row(`Seat ${civ}: first policy turn`, adopted[0]?.turn ?? null, 15, 22));
      if (twentieth?.focus === 'culture') {
        rows.push(row(`Seat ${civ}: culture-focus 20th policy turn`, twentieth.turn, 150, 170));
        for (const other of game.majors.filter(
          ({ focus, civ: id }) =>
            id !== civ &&
            focus.findLast(({ focusTurn }) => focusTurn <= twentieth.turn)?.focus !== 'culture',
        ))
          rows.push(
            row(
              `Seat ${other.civ}: policies at seat ${civ}'s 20th policy`,
              policies.filter((event) => event.civ === other.civ && event.turn <= twentieth.turn)
                .length,
              10,
              15,
            ),
          );
      }
      rows.push(row(`Seat ${civ}: Great Works`, works.filter((event) => event.civ === civ).length));
    }
    if (rules) {
      const tree = (policy: string) => rules.records[policy]?.tree;
      for (const id of rules.order.ptree ?? []) {
        const share = pct(
          policies.filter(({ policy }) => tree(policy) === id).length,
          policies.length,
        );
        rows.push(row(`${id}: policy adoption share (%)`, share));
      }
    }
    const utopia = eventsOf(events, 'ProjectCompleted').findLast(
      ({ project }) => project === 'proj.utopia',
    );
    if (utopia) {
      const start = eventsOf(events, 'ProjectStarted').findLast(
        ({ project, city, seq }) =>
          project === utopia.project && city === utopia.city && seq < utopia.seq,
      );
      if (start) rows.push(row('Utopia build turns', utopia.turn - start.turn + 1, 9, 13));
    }
    return rows;
  },
} satisfies Collector;

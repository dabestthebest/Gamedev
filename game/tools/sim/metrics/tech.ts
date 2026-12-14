import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, pct, row } from '../measure.ts';

const eras = ['Ancient', 'Classical', 'Medieval', 'Renaissance', 'Industrial', 'Modern'];

export default {
  id: 'tech',
  doc: 'technology.md',
  collect(game, events) {
    const boosts = eventsOf(events, 'EurekaTriggered');
    const researched = eventsOf(events, 'TechResearched');
    const keys = new Set(boosts.map(({ civ, tech }) => `${civ}/${tech}`));
    const rows = [
      row(
        'Researched technologies boosted (%)',
        pct(
          researched.filter(({ civ, tech }) => keys.has(`${civ}/${tech}`)).length,
          researched.length,
        ),
      ),
    ];
    for (const [tech, entries] of groupBy(boosts, ({ tech }) => tech))
      rows.push(row(`${tech}: eurekas`, entries.length));
    for (const { civ, focus, metrics } of game.majors) {
      let previous = 0;
      for (const [index, milestone] of metrics.eras.entries()) {
        rows.push(
          row(
            `Seat ${civ} (${milestone.focus ?? 'none'}): ${eras[index]} tech era length (turns)`,
            milestone.turn - previous,
            index === 0 ? 40 : 22,
            index === 0 ? 45 : 30,
          ),
        );
        previous = milestone.turn;
      }
      const tree = eventsOf(events, 'TreeCompleted').find((entry) => entry.civ === civ);
      if (tree) {
        const profile = focus.findLast(({ focusTurn }) => focusTurn <= tree.turn)?.focus;
        rows.push(
          row(
            `Seat ${civ}: tech tree completion turn`,
            tree.turn,
            profile === 'science' ? 150 : undefined,
            profile === 'science' ? 175 : undefined,
          ),
        );
      }
    }
    for (const type of ['dist.campus', 'dist.industrial_zone'])
      rows.push(
        row(
          `First ${type} completion turn`,
          eventsOf(events, 'DistrictCompleted').find(({ district }) => district === type)?.turn ??
            null,
        ),
      );
    return rows;
  },
} satisfies Collector;

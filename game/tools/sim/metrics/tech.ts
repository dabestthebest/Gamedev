import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, pct, row } from '../measure.ts';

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
    const milestones = eventsOf(events, 'CivEraEntered');
    for (const { civ, focus } of game.majors) {
      let start = 1;
      for (const event of milestones.filter((entry) => entry.civ === civ)) {
        const profile = focus.findLast(({ focusTurn }) => focusTurn <= event.turn)?.focus ?? 'none';
        rows.push(
          row(
            `Seat ${civ} (${profile}): turns before ${event.era}`,
            event.turn - start + Number(start === 1),
            start === 1 ? 40 : 22,
            start === 1 ? 45 : 30,
          ),
        );
        start = event.turn;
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

import type { Collector } from '../collectors.ts';
import { eventsOf, row } from '../measure.ts';

export default {
  id: 'reg',
  doc: 'content-registry.md',
  collect(_game, events, _snapshots, rules) {
    if (!rules) return [];
    const chosen = new Set<string>(eventsOf(events, 'PantheonFounded').map(({ belief }) => belief));
    const projects = new Set<string>(
      eventsOf(events, 'ProjectStarted').map(({ project }) => project),
    );
    return [
      ...(rules.order.bel ?? [])
        .filter((id) => rules.records[id]?.class === 'pantheon')
        .map((id) => row(`${id}: chosen`, Number(chosen.has(id)))),
      ...(rules.order.proj ?? [])
        .filter((id) => rules.records[id]?.kind === 'district')
        .map((id) => row(`${id}: started`, Number(projects.has(id)))),
    ];
  },
} satisfies Collector;

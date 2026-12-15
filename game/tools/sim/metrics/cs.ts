import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, pct, row } from '../measure.ts';

export default {
  id: 'cs',
  doc: 'city-states.md',
  collect(game, events) {
    if (!game.setup?.cityStateCount) return [];
    const envoys = groupBy(eventsOf(events, 'EnvoysEarned'), ({ civ }) => civ);
    const rows = [
      row('Levies', eventsOf(events, 'LevyStarted').length),
      row(
        'City-state conquests',
        eventsOf(events, 'CityTransferred').filter(
          ({ from, how }) =>
            from >= game.majors.length &&
            from < game.majors.length + game.setup!.cityStateCount &&
            how === 'captured',
        ).length,
        undefined,
        game.setup.difficulty === 'diff.prince' ? 1 : undefined,
      ),
    ];
    for (const { civ } of game.majors) {
      const earned = envoys.get(civ) ?? [];
      const total = earned.reduce((sum, { count }) => sum + count, 0);
      rows.push(row(`Seat ${civ}: envoys earned`, total));
      rows.push(
        row(
          `Seat ${civ}: envoys from quests (%)`,
          pct(
            earned.reduce((sum, { source, count }) => sum + (source === 'quest' ? count : 0), 0),
            total,
          ),
        ),
      );
    }
    const snapshots = game.watch ?? [];
    for (const [turn, low, high] of [
      [60, 40, 70],
      [120, 60, 90],
      [180, 70, 100],
    ] as const) {
      const atTurn = snapshots.find((sample) => sample.turn === turn);
      rows.push(
        row(
          `T${turn}: city-states with a suzerain (%)`,
          atTurn ? pct(atTurn.anySuzerain, atTurn.cityStates) : null,
          low,
          high,
        ),
      );
    }
    const quests = eventsOf(events, 'QuestIssued');
    const completed = eventsOf(events, 'QuestCompleted');
    for (const [kind, issued] of groupBy(quests, ({ quest }) => quest.kind))
      rows.push(
        row(
          `${kind}: quests completed (%)`,
          pct(completed.filter(({ quest }) => quest.kind === kind).length, issued.length),
        ),
      );
    const changes = eventsOf(events, 'SuzerainChanged');
    const maxShare = snapshots.flatMap(({ cityStates, suzerain }) =>
      cityStates ? [(100 * suzerain) / cityStates] : [],
    );
    rows.push(
      row(
        'Largest sampled city-state share by one major (%)',
        maxShare.length ? Math.max(...maxShare) : null,
      ),
    );
    for (const [id, group] of groupBy(changes, ({ cityState }) => cityState))
      rows.push(
        row(
          `City-state ${id}: suzerain changes per 100 turns`,
          pct(group.length, game.turn - Number(game.outcome === 'timeout')),
          undefined,
          4,
        ),
      );
    return rows;
  },
} satisfies Collector;

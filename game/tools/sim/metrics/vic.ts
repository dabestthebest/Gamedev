import type { Collector } from '../collectors.ts';
import { eventsOf, row } from '../measure.ts';

export default {
  id: 'vic',
  doc: 'victory-flow.md',
  collect(game, events) {
    if (game.setup?.difficulty !== 'diff.prince' || game.outcome !== 'victory') return [];
    const rows = [
      row('Victory turn', game.turn, 150, 200),
      row(
        'Science-focus science victory turn',
        game.type === 'science' && game.victoryFocus === 'science' ? game.turn : null,
      ),
    ];
    const warnings = eventsOf(events, 'VictoryWarning').filter(
      ({ civ, kind }) => civ === game.winner && kind === game.type,
    );
    if (game.type !== 'domination' || game.majors.length > 2)
      rows.push(row('Victory preceded by warning', Number(warnings.length > 0), 1));
    for (const [stage, minimum] of [
      ['tree', 8],
      ['policies', 15],
      ['utopia', 6],
    ] as const) {
      const warning = warnings.find((event) => event.stage === stage);
      if (warning)
        rows.push(row(`${stage} warning lead (turns)`, game.turn - warning.turn, minimum));
    }
    if (game.type === 'culture' && warnings[0])
      rows.push(row('First culture warning lead (turns)', game.turn - warnings[0].turn));
    return rows;
  },
} satisfies Collector;

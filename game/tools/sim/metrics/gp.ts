import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, pct, row } from '../measure.ts';

export default {
  id: 'gp',
  doc: 'great-people.md',
  collect(game, events, _snapshots, rules) {
    const recruited = eventsOf(events, 'GreatPersonRecruited');
    const offers = eventsOf(events, 'GreatPersonOffered');
    const activations = eventsOf(events, 'GreatPersonActivated');
    const rows = [
      row(
        'Patronage share of recruitments (%)',
        pct(
          recruited.filter(({ method }) => method === 'gold' || method === 'faith').length,
          recruited.length,
        ),
      ),
    ];
    if (game.namedEurekas) {
      const { attempts, fallbacks } = game.namedEurekas;
      rows.push(
        row(
          'Named Great Person eurekas falling back (%)',
          pct(fallbacks, attempts),
          undefined,
          rules?.constants.WATCH?.NAMED_EUREKA_FALLBACK_MAX_PCT,
        ),
      );
    }
    for (const { civ, amount, total } of game.greatWorkCulture ?? [])
      rows.push(
        row(
          `T150 seat ${civ}: Great Work culture income share (%)`,
          pct(amount, total),
          rules?.constants.WATCH?.GREAT_WORK_CULTURE_MIN_PCT,
          rules?.constants.WATCH?.GREAT_WORK_CULTURE_MAX_PCT,
        ),
      );
    for (const [cls, entries] of groupBy(offers, ({ cls }) => cls)) {
      if (entries.at(-1)?.people.length === 0)
        rows.push(row(`${cls}: exhaustion turn`, entries.at(-1)!.turn, 150));
    }
    if (rules) {
      const cls = (person: string) => rules.records[person]?.class;
      const prophets = recruited.filter(({ person }) => cls(person) === 'gp.great_prophet');
      rows.push(row('First prophet claim turn', prophets[0]?.turn ?? null));
      rows.push(row('Latest prophet claim turn', prophets.at(-1)?.turn ?? null));
      for (const seat of game.majors) {
        const entries = recruited.filter(({ civ }) => civ === seat.civ);
        for (const [label, group] of groupBy(entries, ({ person, turn }) => {
          const focus = seat.focus.findLast(({ focusTurn }) => focusTurn <= turn)?.focus ?? 'none';
          return `${focus}/${rules.records[person]?.era ?? 'none'}/${cls(person) ?? 'none'}`;
        }))
          rows.push(row(`Seat ${seat.civ} ${label}: Great People recruited`, group.length));
        if (seat.focus.at(-1)?.focus === 'domination')
          for (const kind of ['gp.great_general', 'gp.great_admiral'])
            rows.push(
              row(
                `Seat ${seat.civ}: ${kind} retired`,
                activations.filter(({ civ, person }) => civ === seat.civ && cls(person) === kind)
                  .length,
                1,
              ),
            );
      }
    }
    return rows;
  },
} satisfies Collector;

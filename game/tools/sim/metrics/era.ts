import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, pct, row } from '../measure.ts';

export default {
  id: 'era',
  doc: 'eras-ages.md',
  collect(game, events) {
    if (game.setup?.difficulty !== 'diff.prince') return [];
    const ages = eventsOf(events, 'AgeStarted');
    const rows = [...groupBy(ages, ({ era }) => era)].flatMap(([era, group]) => {
      const share = (age: string) =>
        pct(group.filter((entry) => entry.age === age).length, group.length)!;
      const ageShare = (label: string, value: number, min: number, max: number) =>
        group.length >= 4
          ? row(`${era}: ${label} (%)`, value, min, max)
          : row(`${era}: ${label} (%)`, value);
      return [
        ageShare('Dark Age share', share('dark'), 15, 30),
        ageShare('Normal Age share', share('normal'), 45, 60),
        ageShare('Golden or Heroic Age share', share('golden') + share('heroic'), 20, 30),
      ];
    });
    let turn = 1;
    let previous = 'era.ancient';
    for (const event of eventsOf(events, 'WorldEraStarted')) {
      const starts = event.turn + 1;
      rows.push(
        row(
          `${previous}: world-era length (turns)`,
          starts - turn,
          turn === 1 ? 40 : 20,
          turn === 1 ? 56 : 30,
        ),
      );
      turn = starts;
      previous = event.era;
    }
    const afterGolden = [...groupBy(ages, ({ civ }) => civ).values()].flatMap((history) =>
      history.filter((_, i) => history[i - 1]?.age === 'golden'),
    );
    rows.push(
      row(
        'Dark after Golden (%)',
        pct(afterGolden.filter(({ age }) => age === 'dark').length, afterGolden.length),
        undefined,
        40,
      ),
    );
    rows.push(
      row(
        'Golden after Golden (%)',
        pct(afterGolden.filter(({ age }) => age === 'golden').length, afterGolden.length),
        undefined,
        15,
      ),
    );
    const picks = eventsOf(events, 'DedicationChosen').flatMap(({ dedications }) => dedications);
    for (const id of [...new Set(picks)].sort())
      rows.push(
        row(
          `${id}: dedication pick share (%)`,
          pct(picks.filter((pick) => pick === id).length, picks.length),
        ),
      );
    return rows;
  },
} satisfies Collector;

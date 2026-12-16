import { eraConstant } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { Collector } from '../collectors.ts';
import { eventsOf, groupBy, median, pct, row } from '../measure.ts';

export default {
  id: 'era',
  doc: 'eras-ages.md',
  collect(game, events, _snapshots?: Parameters<Collector['collect']>[2], rules?: Ruleset) {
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
    let previous: (typeof ages)[number]['era'] = 'era.ancient';
    let bounded = 0;
    let atMax = 0;
    for (const event of eventsOf(events, 'WorldEraStarted')) {
      const starts = event.turn + 1;
      const limit = rules && eraConstant(rules, previous, 'maxTurns');
      if (limit !== undefined) {
        bounded++;
        if (starts - turn >= limit) atMax++;
      }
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
    const band = rules?.constants.BALANCE;
    rows.push(
      row(
        'Ancient median score',
        median(game.ancientScores ?? []),
        band?.ANCIENT_SCORE_MEDIAN_MIN,
        band?.ANCIENT_SCORE_MEDIAN_MAX,
      ),
      row(
        'Completed world eras ending at maximum length (%)',
        pct(atMax, bounded),
        undefined,
        band?.ERA_MAX_LENGTH_ENDINGS_MAX_PCT,
      ),
    );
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

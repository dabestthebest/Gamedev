import type { Ruleset } from '#data/ruleset.ts';
import type { Command } from '#rules/api.ts';
import { projectFollowers } from '#rules/religion/selectors.ts';
import type { PressureWorld } from '#rules/religion/selectors.ts';

type Choice = Extract<Command, { type: 'FoundReligion' | 'EnhanceReligion' }>;
type BeliefId = Choice['beliefs'][number];

export function chooseAIReligion(
  rules: Ruleset,
  choices: readonly Choice[],
  world: PressureWorld,
  ownCities: ReadonlySet<number>,
  values: {
    plannedCities: readonly number[];
    shrines: number;
    temples: number;
    educationCities: number;
    foreignReligionNearby: boolean;
    neighbourFollows: boolean;
    recentReligiousFaith: number;
    aggression: number;
    focusYield: string | null;
  },
) {
  const rel = rules.constants.REL!;
  const ai = rules.constants.AI!;
  const horizon = ai.BELIEF_HORIZON!;
  const own = world.cities.filter(({ id }) => ownCities.has(id));
  const coverage = (center: number, tiles: readonly number[]) =>
    tiles.filter((tile) => world.distance(tile, center) <= rel.PRESSURE_RANGE!).length;
  const ownTiles = own.map(({ tile }) => tile);
  const plannedTiles = [...ownTiles, ...values.plannedCities];
  const twiceCovered = world.cities.filter(
    ({ id, tile }) => !ownCities.has(id) && coverage(tile, plannedTiles) >= 2,
  ).length;
  const { shrines, temples, aggression, focusYield } = values;
  const weighted = (amount: number, yieldKind: string) =>
    amount * (yieldKind === focusYield ? ai.BELIEF_FOCUS_MULT! / 100 : 1);
  const order = new Map(
    [...(rules.order.religion ?? []), ...(rules.order.bel ?? [])].map((id, i) => [id, i]),
  );
  const city = new Map(own.map((city) => [city.id, city]));
  const siteOrder = (a: Choice, b: Choice) => {
    if (a.type !== 'FoundReligion' || b.type !== 'FoundReligion') return 0;
    const x = city.get(a.holyCity)!;
    const y = city.get(b.holyCity)!;
    return (
      coverage(y.tile, ownTiles) - coverage(x.tile, ownTiles) ||
      Number(y.holySite) - Number(x.holySite) ||
      x.id - y.id
    );
  };
  const sorted = [...choices].sort(siteOrder);
  const first = sorted[0];
  if (!first) return undefined;
  const forecasts = new Map<string, ReturnType<typeof projectFollowers>>();
  const score = (choice: Choice) => {
    let followers = 0;
    let following = 0;
    if (choice.type === 'FoundReligion') {
      const { religion, holyCity } = choice;
      let forecast = forecasts.get(religion);
      if (!forecast) {
        forecast = projectFollowers(world, rel, ownCities, holyCity, religion, horizon);
        forecasts.set(religion, forecast);
      }
      followers = forecast.foreignFollowers / rel.FOUNDER_FOREIGN_FOLLOWERS_PER_POINT!;
      following = 2 * (forecast.ownFollowing + values.plannedCities.length) + twiceCovered;
    }
    const beliefValues: Partial<Record<BeliefId, number>> = {
      'bel.tithe': weighted(following, 'gold'),
      'bel.pilgrimage': weighted(following, 'faith'),
      'bel.world_church': weighted(followers, 'culture'),
      'bel.cross_cultural_dialogue': weighted(followers, 'science'),
      'bel.work_ethic': weighted(2 * shrines + 4 * temples, 'production'),
      'bel.choral_music': weighted(2 * shrines + 4 * temples, 'culture'),
      'bel.feed_the_world': weighted(2 * shrines + 4 * temples, 'food') + shrines,
      'bel.jesuit_education': 2 * values.educationCities,
      'bel.meeting_house': weighted(6 * temples, 'production'),
      'bel.wat': weighted(6 * temples, 'science'),
      'bel.dar_e_mehr': weighted(6 * temples, 'culture'),
      'bel.stupa': weighted(4 * temples, 'faith'),
      'bel.scripture': values.foreignReligionNearby ? 4 : 2,
      'bel.holy_order': weighted((0.25 * values.recentReligiousFaith) / 20, 'faith'),
      'bel.defender_of_the_faith': 6 * (2 - aggression),
      'bel.crusade': aggression >= 1.2 && values.neighbourFollows ? 8 : 1,
    };
    return horizon * choice.beliefs.reduce((sum, id) => sum + (beliefValues[id] ?? 0), 0);
  };
  const tieOrder = (a: Choice, b: Choice) => {
    const ids = (choice: Choice) => [
      ...(choice.type === 'FoundReligion' ? [choice.religion] : []),
      ...choice.beliefs,
    ];
    const other = ids(b);
    for (const [i, id] of ids(a).entries()) {
      const diff = order.get(id)! - order.get(other[i]!)!;
      if (diff) return diff;
    }
    return 0;
  };
  return sorted
    .filter((choice) => siteOrder(first, choice) === 0)
    .map((choice) => ({ choice, score: score(choice) }))
    .sort((a, b) => b.score - a.score || tieOrder(a.choice, b.choice))[0]!.choice;
}

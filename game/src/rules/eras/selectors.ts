import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { civEra } from '#rules/tech/selectors.ts';
import { breakdownPart } from '#rules/tiles/selectors.ts';
import { ageResult, eraConstant, thresholdModifiers } from './ages.ts';
import { momentRows, availableByLimit, momentInWindow } from './moments.ts';
import { eraAudience } from './world.ts';

export { dedicationForecast } from './forecast.ts';

export function worldEra(state: Readonly<GameState>, ...[]: [RulesContext<Ruleset>]) {
  return state.eras.world;
}

export function eraTurnsLeft(state: Readonly<GameState>, ...[]: [RulesContext<Ruleset>]) {
  const countdown = state.eras.countdown;
  return countdown ? countdown.startsTurn - state.meta.turn : null;
}

export function eraScoreBreakdown(
  state: Readonly<GameState>,
  _ctx: RulesContext<Ruleset>,
  civ: CivId,
) {
  const data = state.eras.civs[civ];
  if (!data) return null;
  const byMoment = new Map<string, { count: number; points: number }>();
  for (const { civ: owner, era, moment, score } of state.history.moments) {
    if (owner !== civ || era !== state.eras.world) continue;
    const row = byMoment.get(moment) ?? { count: 0, points: 0 };
    row.count++;
    row.points += score;
    byMoment.set(moment, row);
  }
  const previous = data.ages.at(-2)?.era;
  const parts = [
    ...(data.carry && previous
      ? [{ ...breakdownPart('BD_ERA_CARRY', data.carry), params: { era: previous } }]
      : []),
    ...[...byMoment].map(([label, { count, points }]) => ({
      ...breakdownPart(label, points, 'add'),
      params: { count },
    })),
  ];
  return { unit: 'integer', total: data.score, parts } as const;
}

export function thresholdBreakdown(
  state: Readonly<GameState>,
  { rules }: RulesContext<Ruleset>,
  civ: CivId,
) {
  const data = state.eras.civs[civ];
  if (!data || data.darkBelow === null || data.goldenAt === null) return null;
  const era = state.eras.world;
  const dark = eraConstant(rules, era, 'darkBase');
  const golden = eraConstant(rules, era, 'goldenBase');
  if (dark === undefined || golden === undefined) return null;
  const { shift, perCity } = thresholdModifiers(rules, data.age);
  const cityPoints = data.darkBelow - dark - shift;
  const make = (base: number, total: number) => ({
    unit: 'integer' as const,
    total,
    parts: [
      { ...breakdownPart('BD_ERA_THRESHOLD_BASE', base), params: { era } },
      {
        ...breakdownPart('BD_ERA_THRESHOLD_CITIES', cityPoints, 'add'),
        params: { count: perCity ? cityPoints / perCity : 0 },
      },
      ...(shift
        ? [
            breakdownPart(
              data.age === 'dark' ? 'BD_ERA_AFTER_DARK' : 'BD_ERA_AFTER_GOLDEN',
              shift,
              'add',
            ),
          ]
        : []),
    ],
  });
  return { darkBelow: make(dark, data.darkBelow), goldenAt: make(golden, data.goldenAt) };
}

export function availableMoments(
  state: Readonly<GameState>,
  { rules }: RulesContext<Ruleset>,
  civ: CivId,
) {
  const data = state.eras.civs[civ];
  if (!data || !state.civs[civ]?.alive) return [];
  return momentRows(rules).filter(
    (row) =>
      momentInWindow(rules, state.eras.world, row) &&
      (!row.dedication || (!data.dedicationChoice && data.dedications.includes(row.dedication))) &&
      availableByLimit(state, rules, data, civ, row),
  );
}

export function eraTimeline(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, viewer: CivId) {
  const complete = state.meta.phase === 'ended' || state.victory.continued;
  const maySee = (civ: CivId) => complete || eraAudience(state, civ, true).civs.includes(viewer);
  return {
    civs: state.civs
      .filter(({ id, kind }) => kind === 'major' && maySee(id))
      .map(({ id }) => ({
        civ: id,
        age: state.eras.civs[id]?.age ?? null,
        era: civEra(state, ctx, id),
        ages: complete || id === viewer ? [...(state.eras.civs[id]?.ages ?? [])] : [],
      })),
    moments: state.history.moments.filter(
      ({ civ, moment }) =>
        complete || civ === viewer || (maySee(civ) && ctx.rules.records[moment]?.limit === 'first'),
    ),
  };
}

export function projectedAge(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const data = state.eras.civs[civ];
  return state.civs[civ]?.alive && data && state.eras.world !== 'era.modern'
    ? ageResult(ctx.rules, data).age
    : null;
}

export function ageLoyaltyPct(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const age = state.eras.civs[civ]?.age;
  const { ERA } = ctx.rules.constants;
  if (age === 'heroic' || age === 'golden') return ERA?.AGE_LOYALTY_PCT_GOLDEN ?? 150;
  if (age === 'dark') return ERA?.AGE_LOYALTY_PCT_DARK ?? 50;
  return ERA?.AGE_LOYALTY_PCT_NORMAL ?? 100;
}

export function lifetimeEraScore(state: Readonly<GameState>, civ: CivId) {
  return state.history.moments.reduce(
    (points, moment) => points + (moment.civ === civ ? moment.score : 0),
    0,
  );
}

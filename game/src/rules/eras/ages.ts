import type { Ruleset } from '#data/ruleset.ts';
import type { EraId } from '#rules/state/ids.ts';
import type { CivEra } from './slice.ts';

export const tally = () => ({ districts: 0, eurekas: 0, routes: 0, kills: 0, captures: 0 });
export const eraIndex = (rules: Ruleset, era: string) => Number(rules.records[era]?.eraIndex ?? -1);

export function eraConstant(rules: Ruleset, era: EraId, field: string) {
  const name = rules.records[era]?.[field];
  return typeof name === 'string' ? rules.constants.ERA?.[name] : undefined;
}

export function thresholdModifiers(rules: Ruleset, age: CivEra['age']) {
  const { ERA } = rules.constants;
  const shift =
    age === 'dark'
      ? -(ERA?.ERA_SHIFT_AFTER_DARK ?? 4)
      : age === 'normal'
        ? 0
        : (ERA?.ERA_SHIFT_AFTER_GOLDEN ?? 4);
  return { shift, perCity: ERA?.ERA_THRESHOLD_PER_CITY ?? 1 };
}

export function thresholds(rules: Ruleset, era: EraId, age: CivEra['age'], cities: number) {
  const dark = eraConstant(rules, era, 'darkBase');
  const golden = eraConstant(rules, era, 'goldenBase');
  const { shift, perCity } = thresholdModifiers(rules, age);
  const bonus = shift + cities * perCity;
  return {
    darkBelow: dark === undefined ? null : dark + bonus,
    goldenAt: golden === undefined ? null : golden + bonus,
  };
}

export function initialEra(rules: Ruleset): CivEra {
  const era = 'era.ancient';
  return {
    score: 0,
    carry: 0,
    age: 'normal',
    dedications: [],
    dedicationChoice: 0,
    once: [],
    eraOnce: [],
    turnCounts: { turn: 1, counts: {} },
    tally: tally(),
    lastTally: tally(),
    ...thresholds(rules, era, 'normal', rules.constants.ERA?.ERA_ANCIENT_CITIES ?? 1),
    ages: [{ era, age: 'normal', turn: 1, score: null, darkBelow: null, goldenAt: null }],
  };
}

export function ageResult(rules: Ruleset, { score, age, darkBelow, goldenAt }: CivEra) {
  const { ERA } = rules.constants;
  if (darkBelow !== null && score < darkBelow) return { age: 'dark', carry: 0 } as const;
  if (goldenAt === null || score < goldenAt) return { age: 'normal', carry: 0 } as const;
  return {
    age: age === 'dark' ? ('heroic' as const) : ('golden' as const),
    carry: Math.min(
      ERA?.ERA_CARRY_MAX ?? 5,
      Math.floor(((score - goldenAt) * (ERA?.ERA_CARRY_PCT ?? 50)) / 100),
    ),
  };
}

export function picks(rules: Ruleset, era: EraId, age: CivEra['age']) {
  if (era === 'era.ancient' || (era === 'era.modern' && (age === 'normal' || age === 'dark')))
    return 0;
  return age === 'heroic'
    ? (rules.constants.ERA?.HEROIC_DEDICATIONS ?? 2)
    : (rules.constants.ERA?.DEDICATIONS_PER_AGE ?? 1);
}

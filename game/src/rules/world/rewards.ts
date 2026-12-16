import type { Ruleset } from '#data/ruleset.ts';

export function campGold(rules: Ruleset, era: number) {
  const world = rules.constants.WORLD!;
  return world.CAMP_GOLD_BASE! + world.CAMP_GOLD_PER_ERA! * era;
}

export function scaleWorldReward(rules: Ruleset, amount: number, era: number) {
  return Math.floor((amount * (100 + rules.constants.WORLD!.VILLAGE_ERA_STEP_PCT! * era)) / 100);
}

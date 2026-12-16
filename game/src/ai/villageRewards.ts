import type { Ruleset } from '#data/ruleset.ts';
import type { Command, villageOfferPreview } from '#rules/api.ts';

type Choice = Extract<Command, { type: 'ChooseVillageReward' }>;
type Preview = NonNullable<ReturnType<typeof villageOfferPreview>>;

export function chooseVillageReward(
  choices: readonly { command: Choice; preview: Preview }[],
  rules: Ruleset,
  order: readonly string[],
  religionWeight: number,
  overMilitaryTarget: boolean,
) {
  const tuning = rules.constants.AIREWARDS!;
  function score(preview: Preview) {
    switch (preview.kind) {
      case 'gold':
        return preview.amount / tuning.VILLAGE_GOLD_DIVISOR!;
      case 'faith':
        return (preview.amount * (religionWeight + 1)) / tuning.VILLAGE_FAITH_DIVISOR!;
      case 'culture':
      case 'science':
        return preview.amount / tuning.VILLAGE_KNOWLEDGE_DIVISOR!;
      case 'eureka':
        return preview.meanScience / tuning.VILLAGE_KNOWLEDGE_DIVISOR!;
      case 'unit':
        return (
          preview.cost *
          tuning.VILLAGE_UNIT_MULT! *
          (preview.military && overMilitaryTarget ? tuning.VILLAGE_SURPLUS_UNIT_PCT! / 100 : 1)
        );
      case 'map':
        return preview.amount * tuning.VILLAGE_MAP_MULT!;
      case 'population':
        return tuning.VILLAGE_POPULATION_VALUE!;
      case 'xp':
        return preview.level ? tuning.VILLAGE_XP_LEVEL_VALUE! : tuning.VILLAGE_XP_VALUE!;
    }
  }
  return choices
    .map(({ command, preview }) => ({
      command,
      score: score(preview),
      order: order.indexOf(command.reward),
    }))
    .sort((a, b) => b.score - a.score || a.order - b.order)[0]?.command;
}

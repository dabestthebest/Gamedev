import type { Command, villageOfferPreview } from '#rules/api.ts';

type Choice = Extract<Command, { type: 'ChooseVillageReward' }>;
type Preview = NonNullable<ReturnType<typeof villageOfferPreview>>;

export function chooseVillageReward(
  choices: readonly { command: Choice; preview: Preview }[],
  order: readonly string[],
  religionWeight: number,
  overMilitaryTarget: boolean,
) {
  function score(preview: Preview) {
    switch (preview.kind) {
      case 'gold':
        return preview.amount / 10;
      case 'faith':
        return (preview.amount * (religionWeight + 1)) / 20;
      case 'culture':
      case 'science':
        return preview.amount / 5;
      case 'eureka':
        return preview.meanScience / 5;
      case 'unit':
        return preview.cost * 4 * (preview.military && overMilitaryTarget ? 0.3 : 1);
      case 'map':
        return preview.amount * 2;
      case 'population':
        return 60;
      case 'xp':
        return preview.level ? 15 : 5;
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

import type { Command } from '#rules/api.ts';

type Choice = Extract<Command, { type: 'FoundPantheon' }>;
export type PantheonValues = Partial<Record<Choice['belief'], number>>;

export const LUMP_TURNS = 20;
export const AMENITY_VALUE = 6;
export const GPP_VALUE = 0.5;

export function chooseAIPantheon(choices: readonly Command[], values: () => PantheonValues) {
  const legal = choices.filter((choice): choice is Choice => choice.type === 'FoundPantheon');
  if (!legal.length) return undefined;
  const scores = values();
  return legal.reduce((best, choice) =>
    (scores[choice.belief] ?? 0) > (scores[best.belief] ?? 0) ? choice : best,
  );
}

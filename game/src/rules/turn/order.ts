export const ROUND_OWNERS = {
  begin: 'turn',
  yields: 'cities',
  deals: 'diplomacy',
  gold: 'cities',
  growth: 'cities',
  production: 'cities',
  research: 'tech',
  culture: 'culture',
  borders: 'cities',
  faith: 'religion',
  religionSpread: 'religion',
  greatPeople: 'greatpeople',
  loyalty: 'loyalty',
  trade: 'trade',
  cityStates: 'citystates',
  barbarians: 'world',
  units: 'units',
  cityDefense: 'combat',
  warWeariness: 'cities',
  diplomacy: 'diplomacy',
  eras: 'eras',
  victory: 'victory',
  history: 'victory',
  log: 'turn',
  advance: 'turn',
} as const;

export type RoundStep = keyof typeof ROUND_OWNERS;

export function runRoundSteps(run: (step: RoundStep) => void, settle: () => void) {
  const steps = Object.keys(ROUND_OWNERS) as RoundStep[];
  for (const step of steps) {
    run(step);
    settle();
  }
}

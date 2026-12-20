import type { GameResult } from './batch.ts';
import { percentile } from './statistics.ts';

export type GateRow = {
  gate: string;
  metric: string;
  value: number | null;
  targetBand?: string;
  population?: number;
  failBand: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  games?: number[];
};

export function evaluateSmoke(
  games: readonly Pick<GameResult['game'], 'g' | 'outcome' | 'error' | 'turn'>[],
  timings: readonly Pick<GameResult['timing'], 'g' | 'plans'>[],
  expectedIndices: readonly number[],
): GateRow[] {
  const failures = expectedIndices.filter((g) => {
    const game = games.find((entry) => entry.g === g);
    return !game || game.error || game.outcome !== 'victory' || game.turn > 350;
  });
  const missing = expectedIndices.filter(
    (g) => !timings.find((entry) => entry.g === g)?.plans.length,
  );
  const samples = timings.flatMap(({ plans }) => plans);
  const planning = (pct: number, ceiling: number): GateRow => {
    const value = percentile(samples, pct);
    return {
      gate: 'TEST-510',
      metric: `Major AI planning p${pct} (ms)`,
      value,
      population: expectedIndices.length,
      targetBand: `0-${ceiling}`,
      failBand: `0-${ceiling}`,
      status: !missing.length && value !== null && value <= ceiling ? 'PASS' : 'FAIL',
      games: [
        ...new Set([
          ...missing,
          ...timings.filter(({ plans }) => plans.some((ms) => ms > ceiling)).map(({ g }) => g),
        ]),
      ].sort((a, b) => a - b),
    };
  };
  return [
    {
      gate: 'TEST-510',
      metric: 'Games without a clean victory by T350',
      value: failures.length,
      population: expectedIndices.length,
      targetBand: '0-0',
      failBand: '0-0',
      status: failures.length ? 'FAIL' : 'PASS',
      games: failures,
    },
    planning(95, 150),
    planning(100, 400),
  ];
}

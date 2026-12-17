import type { GameState } from '#rules/api.ts';
import type { endGameSummary } from '#rules/api.ts';

type Summary = ReturnType<typeof endGameSummary>;

export function hallOfFameRecord(
  state: Readonly<GameState>,
  summary: Summary,
  meta: { gameId: string; recordedAt: string; buildId: string },
) {
  const human = state.civs.find(({ isHuman }) => isHuman);
  if (
    !human ||
    state.victory.continued ||
    state.meta.phase !== 'ended' ||
    !summary.finalScore ||
    summary.hofScore === null ||
    summary.rank === null
  )
    return null;
  const {
    turn,
    difficulty,
    mapSize,
    mapType,
    seed,
    playSeconds,
    humanResult,
    victoryType,
    hofScore,
    rank,
    finalScore,
  } = summary;
  return {
    ...meta,
    rulesetVersion: state.meta.rulesetVersion,
    seed,
    civType: human.civType,
    leader: human.leader,
    difficulty,
    mapSize,
    mapType,
    turn,
    playSeconds,
    humanResult,
    victoryType,
    hofScore,
    rank,
    winnerCivType: summary.winner?.civType ?? null,
    opponents: state.civs.flatMap((civ) =>
      civ.kind === 'major' && !civ.isHuman && civ.civType ? [civ.civType] : [],
    ),
    finalScore: finalScore.total,
    scoreParts: Object.fromEntries(finalScore.parts.map(({ label, value }) => [label, value])),
  };
}

export type HallOfFameRecord = NonNullable<ReturnType<typeof hallOfFameRecord>>;

export function orderHallOfFame(records: HallOfFameRecord[]) {
  return records.sort(
    (a, b) =>
      b.hofScore - a.hofScore ||
      a.turn - b.turn ||
      (a.recordedAt < b.recordedAt ? -1 : Number(a.recordedAt !== b.recordedAt)),
  );
}

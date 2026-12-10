import type { CivId } from '#rules/state/ids.ts';

export function evaluate(
  opponent: CivId | null,
  opponentIsLivingMajor: boolean,
  owner: CivId,
  allies: readonly CivId[],
  atWar: (a: CivId, b: CivId) => boolean,
) {
  return (
    opponent !== null &&
    opponentIsLivingMajor &&
    atWar(owner, opponent) &&
    allies.some((ally) => atWar(ally, opponent))
  );
}

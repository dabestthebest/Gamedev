import type { CivId, ReligionId } from '#rules/state/ids.ts';

export function evaluate(
  religion: ReligionId,
  majority: ReligionId | null,
  owner: CivId,
  friendly: readonly CivId[],
) {
  return majority === religion && friendly.includes(owner);
}

import type { CivId, ReligionId } from '#rules/state/ids.ts';

export function evaluate(
  religion: ReligionId,
  majority: ReligionId | null,
  owner: CivId,
  founder: CivId,
) {
  return majority === religion && owner !== founder;
}

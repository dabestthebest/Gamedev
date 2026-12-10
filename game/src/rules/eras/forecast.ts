import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';

export function dedicationForecast(
  state: Readonly<GameState>,
  { rules }: RulesContext<Ruleset>,
  civ: CivId,
) {
  const tally = state.eras.civs[civ]?.lastTally;
  const points = (moment: string) => Number(rules.records[`moment.${moment}`]?.score ?? 0);
  return {
    'ded.monumentality': (tally?.districts ?? 0) * points('ded_district'),
    'ded.free_inquiry': (tally?.eurekas ?? 0) * points('ded_eureka'),
    'ded.reform_the_coinage': (tally?.routes ?? 0) * points('ded_trade_route'),
    'ded.to_arms':
      (tally?.kills ?? 0) * points('ded_kill') +
      (tally?.captures ?? 0) * points('ded_city_captured'),
  };
}

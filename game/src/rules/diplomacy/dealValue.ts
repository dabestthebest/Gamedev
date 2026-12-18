import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { amenitySurplus } from '#rules/cities/amenities.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, I18nKey } from '#rules/state/ids.ts';
import { availableCopies } from '#rules/tiles/resources.ts';
import { incomeScale, needsStrategic, resourceValue } from './dealItems.ts';
import type { DealTerms } from './deals.ts';
import { atWar, attitude, viewOf } from './selectors.ts';
import type { DealItem } from './slice.ts';

const markup = { hostile: 0, unfriendly: 150, neutral: 110, friendly: 100, close: 90 };
const openBorders = { hostile: 0, unfriendly: 9, neutral: 3, friendly: 1, close: 1 };

export function dealValue(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  evaluator: CivId,
  proposer: CivId,
  terms: DealTerms,
  human = state.civs[evaluator]?.isHuman === true && ctx.options.autoplayCiv !== evaluator,
) {
  const { rules } = ctx;
  const dip = rules.constants.DIP!;
  const band = attitude(state, rules, evaluator, proposer, ctx.options)?.band ?? 'neutral';
  const income = incomeScale(state, ctx, evaluator);
  const untrustworthy =
    (viewOf(state, evaluator, proposer)?.untrustworthyUntil ?? 0) > state.meta.turn;
  const plannedWar = state.ai[evaluator]?.plannedWar?.target === proposer;
  const leader = state.civs[evaluator]?.leader;
  const greed = human || !leader ? 0 : Number(rules.records[leader]?.greed ?? 0);
  const copies = availableCopies(state, ctx, evaluator);
  const value = (item: DealItem, received: boolean) => {
    if (received && untrustworthy && item.kind !== 'gold') return 0;
    switch (item.kind) {
      case 'gold':
        return item.amount;
      case 'goldPerTurn':
        return Math.floor(
          (item.amount * dip.DEAL_TURNS! * (received ? dip.GPT_RECEIVE_PCT! : dip.GPT_GIVE_PCT!)) /
            100,
        );
      case 'openBorders':
        return 10 * income * (received ? dip.OB_RECEIVE_MULT! : openBorders[band]);
      case 'resource':
        return resourceValue(state, ctx, evaluator, item.resource, received);
      case 'city':
        return 0;
    }
  };
  const receive = terms.give.reduce((sum, item) => sum + value(item, true), 0);
  const give = terms.take.reduce((sum, item) => sum + value(item, false), 0);
  const required = Math.ceil((give * (human ? 100 : markup[band]) * (100 + greed)) / 10000);
  const forbidden = terms.take.some((item) => {
    if (item.kind !== 'resource') return false;
    if (rules.records[item.resource]?.class === 'luxury')
      return (
        (copies[item.resource] ?? 0) === 1 &&
        Object.values(state.cities).some(
          (city) => city.owner === evaluator && amenitySurplus(state, ctx, city) < 0,
        )
      );
    return (
      needsStrategic(state, ctx, evaluator, item.resource) &&
      state.civs.some((civ) => civ.alive && civ.kind === 'major' && atWar(state, evaluator, civ.id))
    );
  });
  let reason: I18nKey | null = null;
  if (terms.take.length) {
    if (band === 'hostile') reason = 'DIP_REJECT_HOSTILE';
    else if (forbidden) reason = 'DIP_REJECT_ITEM';
    else if (untrustworthy && terms.take.some((item) => item.kind === 'gold'))
      reason = 'DIP_REJECT_UNTRUSTWORTHY';
    else if (plannedWar && terms.take.some((item) => item.kind === 'openBorders'))
      reason = 'DIP_REJECT_PLANNED_WAR';
    else if (receive < required) reason = 'DIP_REJECT_VALUE';
  }
  return {
    receive,
    give,
    required,
    accept: reason === null,
    reason,
    gap: Math.max(0, required - receive),
  };
}

import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { runningDeals } from '#rules/tiles/resources.ts';
import { applyAttitudeModifier } from './attitude.ts';
import { pairKey } from './contact.ts';
import { endDeal } from './delivery.ts';
import { changeGrievances } from './grievances.ts';
import {
  allied,
  atWar,
  denounced,
  denouncedEither,
  friends,
  hasTreaty,
  isMet,
  viewOf,
} from './selectors.ts';
import type { ProposalTerms } from './slice.ts';

function refusal(state: Readonly<GameState>, rules: Ruleset, civ: CivId, target: CivId) {
  if (
    civ === target ||
    ![civ, target].every((id) => state.civs[id]?.alive && state.civs[id]?.kind === 'major')
  )
    return 'ERR_DIP_NOT_MAJOR';
  if (!isMet(state, civ, target)) return 'ERR_DIP_NOT_MET';
  if (atWar(state, civ, target)) return 'ERR_DIP_AT_WAR';
  if (hasTreaty(state, civ, target)) return 'ERR_DIP_TREATY_ACTIVE';
  return denounced(state, rules, civ, target) ? 'ERR_DIP_ALREADY' : null;
}

export function denouncementBlocks(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  target: CivId,
  terms: ProposalTerms,
) {
  return (
    terms.kind !== 'peace' &&
    !(terms.kind === 'deal' && terms.take.length === 0) &&
    denouncedEither(state, rules, civ, target)
  );
}

export const denounce: CommandHandler<CommandOf<'Denounce'>, Ruleset> = {
  validate(state, { civ, target }, { rules }) {
    const reason = refusal(state, rules, civ, target);
    return reason ? { ok: false, reason, params: {} } : { ok: true };
  },
  apply(state, { civ, target }, ctx) {
    const { rules } = ctx;
    const dip = rules.constants.DIP!;
    viewOf(state, civ, target)!.denounced = state.meta.turn;
    changeGrievances(state, target, civ, 'other', dip.G_DENOUNCE!);
    applyAttitudeModifier(state, ctx, target, civ, 'attitude.denounced_us');
    for (const { id, kind, alive } of state.civs) {
      if (
        kind !== 'major' ||
        !alive ||
        id === civ ||
        id === target ||
        !isMet(state, id, civ) ||
        !isMet(state, id, target)
      )
        continue;
      if (friends(state, id, target))
        applyAttitudeModifier(
          state,
          ctx,
          id,
          civ,
          'attitude.denounced_friend',
          allied(state, id, target) ? dip.DENOUNCED_ALLY_PENALTY! : dip.DENOUNCED_FRIEND_PENALTY!,
        );
      else if (atWar(state, id, target) || denounced(state, rules, id, target))
        applyAttitudeModifier(state, ctx, id, civ, 'attitude.denounced_enemy');
    }
    const key = pairKey(civ, target);
    for (const deal of Object.values(state.diplomacy.deals))
      if (deal.origin !== 'peace' && pairKey(deal.a, deal.b) === key)
        endDeal(state, ctx, deal, 'denounced', civ);
    const passage = new Set(
      runningDeals(state)
        .filter((deal) => deal.origin === 'peace' && pairKey(deal.a, deal.b) === key)
        .flatMap((deal) =>
          deal.items.filter(({ item }) => item.kind === 'openBorders').map(({ from }) => from),
        ),
    );
    viewOf(state, civ, target)!.openBorders = passage.has(civ);
    viewOf(state, target, civ)!.openBorders = passage.has(target);
    for (const { id, from, to } of Object.values(state.diplomacy.proposals))
      if (pairKey(from, to) === key) delete state.diplomacy.proposals[id];
    ctx.emit(
      { type: 'Denounced', by: civ, target },
      { civs: [civ, target], tiles: [], global: false },
    );
    ctx.requestRelocation([civ, target]);
  },
  legal(state, civ, { rules }) {
    return state.civs.flatMap(({ id: target }) =>
      refusal(state, rules, civ, target) ? [] : [{ type: 'Denounce', civ, target }],
    );
  },
};

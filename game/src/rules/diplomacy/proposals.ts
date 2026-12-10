import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { allocateId } from '#rules/state/allocate.ts';
import type { CivId, I18nKey } from '#rules/state/ids.ts';
import { dealValue } from './dealValue.ts';
import { concludeDeal, validateDeal } from './deals.ts';
import { denouncementBlocks } from './denounce.ts';
import { evaluateJointWar, jointWarRefusal, signJointWar } from './jointWar.ts';
import { applyPeace, validatePeace } from './peace.ts';
import { evaluatePeace } from './peaceValue.ts';
import { viewOf } from './selectors.ts';
import type { Proposal, ProposalTerms } from './slice.ts';
import { evaluateTreaty, signTreaty, treatyKinds, treatyRefusal } from './treaties.ts';

const scope = ({ from, to }: Proposal) => ({ civs: [from, to], tiles: [], global: false });
const refused = (reason: I18nKey) => ({ ok: false as const, reason, params: {} });

const treaty = (kind: ProposalTerms['kind']) =>
  kind === 'friendship' || kind === 'defensivePact' || kind === 'alliance';
const supported = (kind: ProposalTerms['kind']) =>
  kind === 'deal' || kind === 'peace' || kind === 'jointWar' || treaty(kind);
const declineKey = (terms: ProposalTerms) =>
  `decline:${terms.kind === 'deal' && !terms.take.length ? 'gift' : terms.kind}`;
const toHuman = (state: Readonly<GameState>, from: CivId, to: CivId) =>
  !state.civs[from]?.isHuman && state.civs[to]?.isHuman;

function refusal(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  to: CivId,
  terms: ProposalTerms,
  response = false,
) {
  if (denouncementBlocks(state, ctx.rules, from, to, terms)) return 'ERR_DIP_DENOUNCED';
  if (terms.kind === 'peace') {
    if (from === to || !state.civs[to]?.alive || state.civs[to]?.kind === 'barbarian')
      return 'ERR_DIP_NOT_MAJOR';
    return validatePeace(state, ctx, from, to, terms);
  }
  if (!treaty(terms.kind) && terms.kind !== 'jointWar' && terms.kind !== 'deal')
    return 'ERR_ENGINE_UNIMPLEMENTED_COMMAND';
  const reason =
    terms.kind === 'jointWar'
      ? jointWarRefusal(state, ctx, from, to, terms)
      : terms.kind === 'deal'
        ? validateDeal(state, ctx, from, to, terms)
        : treatyRefusal(state, ctx.rules, from, to, terms.kind);
  if (reason) return reason;
  const cooldowns = viewOf(state, from, to)?.cooldowns;
  if (
    !response &&
    toHuman(state, from, to) &&
    [cooldowns?.proposal, cooldowns?.[declineKey(terms)]].some(
      (until) => until != null && until > state.meta.turn,
    )
  )
    return 'ERR_DIP_COOLDOWN';
  if (!response && toHuman(state, from, to) && terms.kind === 'deal' && terms.take.length) {
    const { receive, give } = dealValue(state, ctx, to, from, terms);
    if (receive < give) return 'ERR_DIP_AI_GATE';
  }
  return null;
}

function answer(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  proposal: Proposal,
  accepted: boolean,
  reason: I18nKey | null,
  gap: number | null = null,
) {
  const { id, from, to, terms } = proposal;
  delete state.diplomacy.proposals[id];
  ctx.emit(
    { type: 'ProposalAnswered', proposal: id, from, to, accepted, reason, gap },
    scope(proposal),
  );
  if (accepted) {
    if (terms.kind === 'peace') applyPeace(state, ctx, from, to, terms);
    else if (terms.kind === 'deal') concludeDeal(state, ctx, from, to, terms);
    else if (terms.kind === 'jointWar') signJointWar(state, ctx, from, to, terms);
    else if (treaty(terms.kind)) signTreaty(state, ctx, from, to, terms.kind);
  } else if (terms.kind !== 'peace' && supported(terms.kind) && toHuman(state, from, to)) {
    viewOf(state, from, to)!.cooldowns[declineKey(terms)] =
      state.meta.turn + ctx.rules.constants.DIP!.DECLINED_COOLDOWN!;
  }
}

export const propose: CommandHandler<CommandOf<'Propose'>, Ruleset> = {
  validate(state, { civ, to, terms }, ctx) {
    const reason = refusal(state, ctx, civ, to, terms);
    return reason ? refused(reason) : { ok: true };
  },
  apply(state, { civ: from, to, terms }, ctx) {
    if (!supported(terms.kind)) return;
    const id = allocateId(state.meta);
    const proposal = { id, from, to, terms, turn: state.meta.turn };
    ctx.emit({ type: 'ProposalMade', proposal: id, from, to, terms }, scope(proposal));
    if (state.civs[to]?.isHuman) {
      if (terms.kind !== 'peace' && toHuman(state, from, to))
        viewOf(state, from, to)!.cooldowns.proposal =
          state.meta.turn + ctx.rules.constants.DIP!.DEAL_PROPOSAL_INTERVAL!;
      state.diplomacy.proposals[id] = proposal;
      return;
    }
    if (terms.kind === 'jointWar') {
      const { reason, gap } = evaluateJointWar(state, ctx, from, to, terms);
      answer(state, ctx, proposal, !reason, reason, gap);
      return;
    }
    if (terms.kind === 'deal') {
      const { accept, reason, gap } = dealValue(state, ctx, to, from, terms);
      answer(state, ctx, proposal, accept, reason, reason === 'DIP_REJECT_VALUE' ? gap : null);
      return;
    }
    const reason =
      terms.kind === 'peace'
        ? evaluatePeace(state, ctx, to, from, { ...terms, give: terms.take, take: terms.give })
        : treaty(terms.kind)
          ? evaluateTreaty(state, ctx.rules, from, to, terms.kind)
          : null;
    answer(state, ctx, proposal, !reason, reason);
  },
  legal(state, civ, ctx) {
    const candidates: ProposalTerms[] = [
      { kind: 'peace', give: [], take: [] },
      ...treatyKinds.map((kind) => ({ kind })),
      ...state.civs
        .filter(({ id, kind, alive }) => id !== civ && kind === 'major' && alive)
        .map(({ id: target }) => ({ kind: 'jointWar' as const, target, give: [] })),
    ];
    return state.civs.flatMap(({ id: to }) =>
      candidates.flatMap((terms) =>
        refusal(state, ctx, civ, to, terms) ? [] : [{ type: 'Propose', civ, to, terms }],
      ),
    );
  },
};

export const respondProposal: CommandHandler<CommandOf<'RespondProposal'>, Ruleset> = {
  validate(state, { civ, proposal: id, accept }, ctx) {
    const proposal = state.diplomacy.proposals[id];
    if (!proposal || proposal.to !== civ || !supported(proposal.terms.kind))
      return refused('ERR_DIP_NO_PROPOSAL');
    const reason = accept ? refusal(state, ctx, proposal.from, civ, proposal.terms, true) : null;
    return reason ? refused(reason) : { ok: true };
  },
  apply(state, { proposal: id, accept }, ctx) {
    answer(state, ctx, state.diplomacy.proposals[id]!, accept, null);
  },
  legal(state, civ, ctx) {
    return Object.values(state.diplomacy.proposals).flatMap(({ id, to, from, terms }) =>
      to === civ && supported(terms.kind)
        ? (refusal(state, ctx, from, civ, terms, true) ? [false] : [true, false]).map((accept) => ({
            type: 'RespondProposal',
            civ,
            proposal: id,
            accept,
          }))
        : [],
    );
  },
};

export function expireProposals(state: GameState, ctx: RulesContext<Ruleset>, civ: CivId) {
  for (const proposal of Object.values(state.diplomacy.proposals))
    if (proposal.to === civ && supported(proposal.terms.kind))
      answer(state, ctx, proposal, false, null);
}

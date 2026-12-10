import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { allocateId } from '#rules/state/allocate.ts';
import type { CivId, I18nKey } from '#rules/state/ids.ts';
import { denouncementBlocks } from './denounce.ts';
import { applyPeace, validatePeace } from './peace.ts';
import { evaluatePeace } from './peaceValue.ts';
import type { Proposal } from './slice.ts';

const scope = ({ from, to }: Proposal) => ({ civs: [from, to], tiles: [], global: false });
const refused = (reason: I18nKey) => ({ ok: false as const, reason, params: {} });

function answer(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  proposal: Proposal,
  accepted: boolean,
  reason: I18nKey | null,
) {
  const { id, from, to, terms } = proposal;
  delete state.diplomacy.proposals[id];
  ctx.emit(
    { type: 'ProposalAnswered', proposal: id, from, to, accepted, reason, gap: null },
    scope(proposal),
  );
  if (accepted && terms.kind === 'peace') applyPeace(state, ctx, from, to, terms);
}

export const propose: CommandHandler<CommandOf<'Propose'>, Ruleset> = {
  validate(state, { civ, to, terms }, ctx) {
    if (denouncementBlocks(state, ctx.rules, civ, to, terms)) return refused('ERR_DIP_DENOUNCED');
    if (terms.kind !== 'peace') return refused('ERR_ENGINE_UNIMPLEMENTED_COMMAND');
    if (civ === to || !state.civs[to]?.alive || state.civs[to]?.kind === 'barbarian')
      return refused('ERR_DIP_NOT_MAJOR');
    const reason = validatePeace(state, ctx, civ, to, terms);
    return reason ? refused(reason) : { ok: true };
  },
  apply(state, { civ: from, to, terms }, ctx) {
    if (terms.kind !== 'peace') return;
    const id = allocateId(state.meta);
    const proposal = { id, from, to, terms, turn: state.meta.turn };
    ctx.emit({ type: 'ProposalMade', proposal: id, from, to, terms }, scope(proposal));
    if (state.civs[to]?.isHuman) {
      state.diplomacy.proposals[id] = proposal;
      return;
    }
    const reason = evaluatePeace(state, ctx, to, from, {
      ...terms,
      give: terms.take,
      take: terms.give,
    });
    answer(state, ctx, proposal, !reason, reason);
  },
  legal(state, civ, ctx) {
    const terms = { kind: 'peace' as const, give: [], take: [] };
    return state.civs.flatMap(({ id: to, alive, kind }) =>
      alive && to !== civ && kind !== 'barbarian' && !validatePeace(state, ctx, civ, to, terms)
        ? [{ type: 'Propose', civ, to, terms }]
        : [],
    );
  },
};

export const respondProposal: CommandHandler<CommandOf<'RespondProposal'>, Ruleset> = {
  validate(state, { civ, proposal: id, accept }, ctx) {
    const proposal = state.diplomacy.proposals[id];
    if (!proposal || proposal.to !== civ || proposal.terms.kind !== 'peace')
      return refused('ERR_DIP_NO_PROPOSAL');
    const reason = accept ? validatePeace(state, ctx, proposal.from, civ, proposal.terms) : null;
    return reason ? refused(reason) : { ok: true };
  },
  apply(state, { proposal: id, accept }, ctx) {
    answer(state, ctx, state.diplomacy.proposals[id]!, accept, null);
  },
  legal(state, civ, ctx) {
    return Object.values(state.diplomacy.proposals).flatMap(({ id, to, from, terms }) =>
      to === civ && terms.kind === 'peace'
        ? (validatePeace(state, ctx, from, civ, terms) ? [false] : [true, false]).map((accept) => ({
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
    if (proposal.to === civ && proposal.terms.kind === 'peace')
      answer(state, ctx, proposal, false, null);
}

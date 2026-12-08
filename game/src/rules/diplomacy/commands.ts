import type { CivId, ProposalId } from '#rules/state/ids.ts';
import type { CommandOf } from '#rules/engine/commands.ts';
import type { ProposalTerms } from './slice.ts';

export interface DiplomacyCommandPayloads {
  Propose: { to: CivId; terms: ProposalTerms };
  RespondProposal: { proposal: ProposalId; accept: boolean };
  DeclareWar: { target: CivId };
  Denounce: { target: CivId };
  CancelTreaty: { target: CivId; kind: 'friendship' | 'defensivePact' | 'alliance' };
}

export type DiplomacyCommand = CommandOf<DiplomacyCommandPayloads>;

export type { DealItem, ProposalTerms } from './slice.ts';

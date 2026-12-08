import type {
  AttitudeModifierId,
  CasusBelliId,
  CivId,
  DealId,
  I18nKey,
  PromiseKindId,
  ProposalId,
} from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { ProposalTerms } from './slice.ts';
import type { T10 } from '#core/types.ts';

export interface DiplomacyEventPayloads {
  CivsMet: { a: CivId; b: CivId };
  ProposalMade: { proposal: ProposalId; from: CivId; to: CivId; terms: ProposalTerms };
  ProposalAnswered: {
    proposal: ProposalId;
    from: CivId;
    to: CivId;
    accepted: boolean;
    reason: I18nKey | null;
    gap: T10 | null;
  };
  DealConcluded: { deal: DealId; a: CivId; b: CivId };
  DealEnded: {
    deal: DealId;
    a: CivId;
    b: CivId;
    cause: 'expired' | 'war' | 'broken' | 'resourceLost' | 'eliminated' | 'denounced';
  };
  WarDeclared: {
    aggressor: CivId;
    target: CivId;
    casusBelli: CasusBelliId;
    joined: CivId[];
    reason: I18nKey | null;
  };
  PeaceMade: { a: CivId; b: CivId };
  Denounced: { by: CivId; target: CivId };
  TreatySigned: {
    a: CivId;
    b: CivId;
    kind: 'friendship' | 'defensivePact' | 'alliance' | 'jointWar';
    target: CivId | null;
  };
  TreatyEnded: {
    a: CivId;
    b: CivId;
    kind: 'friendship' | 'defensivePact' | 'alliance';
    cause: 'expired' | 'cancelled' | 'war' | 'eliminated';
  };
  AllianceLevelUp: { a: CivId; b: CivId; level: number };
  PromiseMade: { by: CivId; to: CivId; promise: PromiseKindId };
  PromiseBroken: { by: CivId; to: CivId; promise: PromiseKindId };
  TroopsMassing: { by: CivId; target: CivId };
  AttitudeModifierApplied: { from: CivId; to: CivId; key: AttitudeModifierId; value: T10 };
}

export type DiplomacyEvent = EventOf<DiplomacyEventPayloads>;

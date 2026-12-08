import type { CommandOf } from '#rules/engine/commands.ts';
import type { GreatPersonId, UnitId } from '#rules/state/ids.ts';

export interface GreatpeopleCommandPayloads {
  ActivateGreatPerson: { unit: UnitId };
  RecruitGreatPerson: { person: GreatPersonId };
  PassGreatPerson: { person: GreatPersonId };
  PatronizeGreatPerson: { person: GreatPersonId; currency: 'gold' | 'faith' };
}

export type GreatpeopleCommand = CommandOf<GreatpeopleCommandPayloads>;

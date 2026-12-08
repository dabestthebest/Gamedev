import type { CityId } from '#rules/state/ids.ts';
import type { CommandOf } from '#rules/engine/commands.ts';

export interface LoyaltyCommandPayloads {
  AnswerFreeCity: { city: CityId; accept: boolean };
}

export type LoyaltyCommand = CommandOf<LoyaltyCommandPayloads>;

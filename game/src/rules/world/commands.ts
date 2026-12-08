import type { CommandOf } from '#rules/engine/commands.ts';
import type { VillageRewardId } from '#rules/state/ids.ts';

export interface WorldCommandPayloads {
  ChooseVillageReward: { reward: VillageRewardId };
}

export type WorldCommand = CommandOf<WorldCommandPayloads>;

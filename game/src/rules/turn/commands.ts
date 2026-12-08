import type {
  AttitudeModifierId,
  CityId,
  CivId,
  TechId,
  UnitId,
  UnitTypeId,
  VillageRewardId,
} from '#rules/state/ids.ts';
import type { CommandOf } from '#rules/engine/commands.ts';
import type { ProposalTerms } from '#rules/diplomacy/slice.ts';
import type { QueueItem } from '#rules/state/types.ts';
import type { T10, TileIndex } from '#core/types.ts';

export type DebugOp =
  | {
      kind: 'revealMap';
    }
  | {
      kind: 'grantTech';
      tech: TechId;
    }
  | {
      kind: 'setGold';
      amount: T10;
    }
  | {
      kind: 'setFaith';
      amount: T10;
    }
  | {
      kind: 'addCulture';
      amount: T10;
    }
  | {
      kind: 'spawnUnit';
      unitType: UnitTypeId;
      tile: TileIndex;
      owner: CivId;
    }
  | {
      kind: 'removeUnit';
      unit: UnitId;
    }
  | {
      kind: 'setPopulation';
      city: CityId;
      population: number;
    }
  | {
      kind: 'setHp';
      unit: UnitId;
      hp: number;
    }
  | {
      kind: 'setXp';
      unit: UnitId;
      xp: number;
    }
  | {
      kind: 'meet';
      other: CivId;
    }
  | {
      kind: 'declareWar';
      a: CivId;
      b: CivId;
    }
  | {
      kind: 'propose';
      from: CivId;
      to: CivId;
      terms: ProposalTerms;
    }
  | {
      kind: 'setVillageOffer';
      civ: CivId;
      tile: TileIndex;
      unit: UnitId;
      options: VillageRewardId[];
    }
  | {
      kind: 'freeCityOffer';
      city: CityId;
      to: CivId;
    }
  | {
      kind: 'setResearchProgress';
      civ: CivId;
      tech: TechId;
      progress: T10;
    }
  | {
      kind: 'addAttitudeModifier';
      civ: CivId;
      other: CivId;
      key: AttitudeModifierId;
      value: T10;
    }
  | {
      kind: 'completeItem';
      city: CityId;
      item: QueueItem;
    }
  | {
      kind: 'setItemProgress';
      city: CityId;
      item: QueueItem;
      progress: T10;
    }
  | {
      kind: 'setCityHp';
      city: CityId;
      hp: number;
      wallHp: number;
    };

export interface TurnCommandPayloads {
  EndTurn: { force: boolean };
  Retire: Record<never, never>;
  ContinueAfterVictory: Record<never, never>;
  Debug: { op: DebugOp };
}

export type TurnCommand = CommandOf<TurnCommandPayloads>;

import type { CityId, CivId, UnitId, UnitTypeId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { TileIndex } from '#core/types.ts';

export type Combatant = {
  kind: 'unit' | 'city' | 'district';
  id: number;
  civ: CivId;
  tile: TileIndex;
  unitType: UnitTypeId | null;
  strength: number;
  hpBefore: number;
  damage: number;
  hpAfter: number;
  xp: number;
  killed: boolean;
};

export interface CombatEventPayloads {
  CombatResolved: {
    kind: 'melee' | 'ranged' | 'bombard' | 'cityStrike' | 'encampmentStrike';
    attacker: Combatant;
    defender: Combatant;
    rolls: number[];
    wallsDamage: number;
  };
  SackTriggered: { city: CityId; unit: UnitId };
  WallsDestroyed: { city: CityId };
  DistrictCaptured: { tile: TileIndex; by: CivId };
}

export type CombatEvent = EventOf<CombatEventPayloads>;

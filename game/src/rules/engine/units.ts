import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import type { RulesContext } from './types.ts';

type Removal = Extract<GameEvent, { type: 'UnitRemoved' }>;

export function removeUnit<R>(
  state: GameState,
  ctx: RulesContext<R>,
  unit: Unit,
  cause: Removal['cause'],
  by: Removal['by'],
) {
  delete state.units[unit.id];
  ctx.emit(
    {
      type: 'UnitRemoved',
      unit: unit.id,
      owner: unit.owner,
      unitType: unit.type,
      tile: unit.tile,
      cause,
      by,
    },
    { tiles: [unit.tile], civs: by === null ? [unit.owner] : [unit.owner, by], global: false },
  );
}

export function transferUnit<R>(
  state: GameState,
  ctx: RulesContext<R>,
  unit: Unit,
  to: CivId,
  cause: 'capture' | 'levy',
) {
  const record = state.units[unit.id]!;
  const from = record.owner;
  record.owner = to;
  if (cause === 'capture')
    ctx.emit(
      { type: 'UnitCaptured', unit: unit.id, from, to, tile: record.tile },
      { tiles: [record.tile], civs: [from, to], global: false },
    );
  else {
    record.order = null;
    ctx.emit(
      {
        type: 'UnitCreated',
        unit: record.id,
        owner: to,
        unitType: record.type,
        tile: record.tile,
        cause,
      },
      { tiles: [record.tile], civs: [from, to], global: false },
    );
  }
}

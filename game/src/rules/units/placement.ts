import { hexRing, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isPassableLand, isWater, neighbours } from '#rules/map/selectors.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import { hasStackSlot, unitSlot } from '#rules/movement/stack.ts';
import { allocateId } from '#rules/state/allocate.ts';
import type { UnitTypeId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { initialCharges } from '#rules/tiles/charges.ts';

export { hasStackSlot, unitSlot } from '#rules/movement/stack.ts';

export function canFortify(rules: Ruleset, unit: Unit) {
  if (unit.embarked || unitSlot(rules, unit.type) !== 'military') return false;
  const cls = rules.records[unit.type]?.class;
  return (
    cls === 'uclass.melee' ||
    cls === 'uclass.anti_cavalry' ||
    cls === 'uclass.ranged' ||
    cls === 'uclass.siege' ||
    cls === 'uclass.recon' ||
    cls === 'uclass.heavy_cavalry'
  );
}

type Cause = Extract<GameEvent, { type: 'UnitCreated' }>['cause'];
type Creation = Pick<
  Unit,
  'owner' | 'type' | 'tile' | 'charges' | 'xpBonusPct' | 'movesBonus' | 'homeCity'
> & {
  cause: Cause;
};

export function createUnit(state: GameState, ctx: RulesContext<Ruleset>, spec: Creation) {
  const { owner, type, tile, cause, charges, xpBonusPct, movesBonus, homeCity } = spec;
  const baseMoves = ctx.rules.records[type]?.moves;
  if (
    typeof baseMoves !== 'number' ||
    !state.civs[owner]?.alive ||
    !hasStackSlot(state, ctx.rules, owner, type, tile)
  )
    return null;
  const id = allocateId(state.meta);
  const embarked = isWater(state, tile) && unitSlot(ctx.rules, type) !== 'ship';
  const ready =
    cause === 'start' ||
    (state.meta.activeCiv === owner && cause !== 'trained' && cause !== 'upgraded');
  const unit: Unit = {
    id,
    owner,
    type,
    tile,
    hp: ctx.rules.constants.UNIT?.UNIT_MAX_HP ?? 100,
    moves: 0,
    maxMoves: baseMoves,
    xp: 0,
    xpBonusPct,
    movesBonus,
    promotions: [],
    embarked,
    charges,
    order: null,
    homeCity,
    createdTurn: state.meta.turn,
    movedTurn: null,
    attackedTurn: null,
    pillagedTurn: null,
    attacksThisTurn: 0,
    movementLocked: false,
    fortifyTurns: 0,
  };
  state.units[id] = unit;
  unit.maxMoves = maxMovement(state, ctx, unit);
  if (ready) unit.moves = unit.maxMoves;
  ctx.emit(
    { type: 'UnitCreated', owner, unit: id, tile, unitType: type, cause },
    {
      tiles: [tile],
      civs: [owner],
      global: false,
    },
  );
  return id;
}

export function addStartingUnits(state: GameState, ctx: RulesContext<Ruleset>) {
  const { map } = state;
  for (const civ of state.civs) {
    if (civ.kind !== 'major') continue;
    const start = map.starts[civ.id]!;
    const near = [
      start,
      ...neighbours(state, start),
      ...hexRing(toAxial(tileOffset(start, map.width)), 2).flatMap((hex) => {
        const tile = tileIndex(toOffset(hex), map.width, map.height);
        return tile === null ? [] : [tile];
      }),
    ];
    const roster: UnitTypeId[] = ['unit.settler', 'unit.warrior', 'unit.scout'];
    const extra = ctx.rules.records[civ.difficulty]?.aiExtraStartUnits;
    if (!civ.isHuman && Array.isArray(extra)) roster.push(...(extra as UnitTypeId[]));
    for (const type of roster) {
      const tile = near.find(
        (i) => isPassableLand(state, i) && hasStackSlot(state, ctx.rules, civ.id, type, i),
      );
      const charges = ctx.rules.records[type]?.charges;
      if (
        tile === undefined ||
        typeof charges !== 'number' ||
        createUnit(state, ctx, {
          owner: civ.id,
          type,
          tile,
          cause: 'start',
          charges: initialCharges(state, ctx, civ.id, type, charges),
          xpBonusPct: 0,
          movesBonus: 0,
          homeCity: null,
        }) === null
      )
        throw new Error(`ERR_UNITS_NO_SPACE: civ ${civ.id}, ${type}`);
    }
  }
}

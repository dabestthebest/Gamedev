import { hexDistance, hexRing, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import { difficultyRow } from '#rules/engine/difficulty.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isPassableLand, isWater, neighbours } from '#rules/map/selectors.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import { hasStackSlot, unitSlot } from '#rules/movement/stack.ts';
import { allocateId } from '#rules/state/allocate.ts';
import type { DistrictTypeId, UnitTypeId } from '#rules/state/ids.ts';
import type { City, Unit } from '#rules/state/types.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { grantPromotionLevel } from './experience.ts';

export { hasStackSlot, unitSlot } from '#rules/movement/stack.ts';

function districtFlag(
  rules: Ruleset,
  type: DistrictTypeId,
  flag: 'navalProduction' | 'spawnsNaval' | 'spawnsLand',
) {
  const flags = rules.records[type]?.flags as Record<string, boolean> | undefined;
  return flags?.[flag] === true;
}

export function navalSites(state: Readonly<GameState>, rules: Ruleset, city: City) {
  return Object.values(state.districts.byTile).filter(
    (district) =>
      district.city === city.id &&
      district.tile !== city.tile &&
      district.complete &&
      districtFlag(rules, district.type, 'navalProduction'),
  );
}

export function spawn(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  type: UnitTypeId,
  radius = rules.constants.UNIT?.UNIT_PLACE_RADIUS ?? 3,
) {
  if (type === 'unit.trader') return city.tile;
  const { width } = state.map;
  const center = toAxial(tileOffset(city.tile, width));
  const ship = rules.records[type]?.domain === 'naval';
  const ocean = state.tech.civs[city.owner]?.known.includes('tech.navigation');
  const navalTile = (tile: TileIndex) =>
    isWater(state, tile) && (ocean || state.map.tiles[tile]!.terrain !== 'ter.ocean');
  const free = (tile: TileIndex) => hasStackSlot(state, rules, city.owner, type, tile);
  if (ship) {
    const harbor = navalSites(state, rules, city).find(
      ({ tile, type }) => districtFlag(rules, type, 'spawnsNaval') && navalTile(tile) && free(tile),
    );
    if (harbor) return harbor.tile;
    if (free(city.tile)) return city.tile;
  } else if (unitSlot(rules, type) === 'military') {
    const encampment = Object.values(state.districts.byTile).find(
      ({ city: id, tile, type, complete, hp }) =>
        id === city.id &&
        complete &&
        hp > 0 &&
        districtFlag(rules, type, 'spawnsLand') &&
        isPassableLand(state, tile) &&
        free(tile),
    );
    if (encampment) return encampment.tile;
  }
  return state.map.tiles
    .flatMap(({ owner }, tile) => {
      if (
        (owner !== null && owner !== city.owner) ||
        !(ship ? navalTile(tile) : isPassableLand(state, tile))
      )
        return [];
      const distance = hexDistance(center, toAxial(tileOffset(tile, width)));
      return distance <= radius ? [{ tile, distance }] : [];
    })
    .sort((a, b) => a.distance - b.distance || a.tile - b.tile)
    .find(({ tile }) => free(tile))?.tile;
}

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
    charges: type === 'unit.legion' ? initialCharges(state, ctx, owner, type, 0) : charges,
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
  const { aiExtraStartUnits, aiStartPromotions } = difficultyRow(state, ctx);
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
    if (!civ.isHuman) roster.push(...aiExtraStartUnits);
    for (const type of roster) {
      const tile = near.find(
        (i) => isPassableLand(state, i) && hasStackSlot(state, ctx.rules, civ.id, type, i),
      );
      const charges = ctx.rules.records[type]?.charges;
      if (tile === undefined || typeof charges !== 'number')
        throw new Error(`ERR_UNITS_NO_SPACE: civ ${civ.id}, ${type}`);
      const id = createUnit(state, ctx, {
        owner: civ.id,
        type,
        tile,
        cause: 'start',
        charges: initialCharges(state, ctx, civ.id, type, charges),
        xpBonusPct: 0,
        movesBonus: 0,
        homeCity: null,
      });
      if (id === null) throw new Error(`ERR_UNITS_NO_SPACE: civ ${civ.id}, ${type}`);
      const slot = unitSlot(ctx.rules, type);
      if (!civ.isHuman && (slot === 'military' || slot === 'ship'))
        for (let level = 0; level < aiStartPromotions; level++)
          grantPromotionLevel(state, ctx, state.units[id]!);
    }
  }
}

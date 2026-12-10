import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isLand, isPassable, neighbours, riverBetween } from '#rules/map/selectors.ts';
import { atWar, unitExertsZoc } from '#rules/movement/zoc.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { isHalfKnown } from '#rules/tech/selectors.ts';
import { unitSlot } from '#rules/units/placement.ts';

const walls = ['bld.ancient_walls', 'bld.medieval_walls', 'bld.renaissance_walls'];
export const wallBuilding = (id: string) => walls.includes(id);
export const combatConstant = (rules: Ruleset, key: string, fallback: number) =>
  rules.constants.UNIT?.[key] ?? fallback;
export const hostile = atWar;

export const wallTier = (state: Readonly<GameState>, city: City) =>
  Math.max(
    0,
    ...(state.districts.byTile[city.tile]?.buildings ?? []).map(({ id }) => walls.indexOf(id) + 1),
  );

export function urbanWalls(state: Readonly<GameState>, owner: CivId) {
  const kind = state.civs[owner]?.kind;
  if (kind === 'major') return state.tech.civs[owner]?.known.includes('tech.steel') ?? false;
  return (kind === 'cityState' || kind === 'freeCities') && isHalfKnown(state, 'tech.steel');
}

function tierMaximum(rules: Ruleset, tier: number) {
  const key = ['', 'WALL_HP_ANCIENT', 'WALL_HP_MEDIEVAL', 'WALL_HP_RENAISSANCE'][tier]!;
  return tier === 0 ? 0 : combatConstant(rules, key, tier * 75);
}

export const cityMaxHp = (rules: Ruleset) => combatConstant(rules, 'CITY_MAX_HP', 200);
export function setCityHp(_state: GameState, ctx: RulesContext<Ruleset>, city: City, hp: number) {
  city.hp = Math.max(0, Math.min(cityMaxHp(ctx.rules), hp));
}
export function initCityDefense(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  wallHp = tierMaximum(ctx.rules, wallTier(state, city)),
) {
  setCityHp(state, ctx, city, cityMaxHp(ctx.rules));
  city.wallHp = wallHp;
}
export const standingWalls = (city: City) => city.hp > 0 && city.wallHp > 0;
export const encampmentMaxHp = (rules: Ruleset) => combatConstant(rules, 'ENCAMPMENT_MAX_HP', 100);
export function restoreEncampment(state: GameState, rules: Ruleset, tile: number) {
  const district = state.districts.byTile[tile];
  if (district?.type === 'dist.encampment' && district.complete)
    district.hp = encampmentMaxHp(rules);
}
const wallMaximum = (state: Readonly<GameState>, rules: Ruleset, city: City) =>
  urbanWalls(state, city.owner)
    ? combatConstant(rules, 'WALL_HP_URBAN', 300)
    : tierMaximum(rules, wallTier(state, city));

export function addWallBuilding(state: GameState, rules: Ruleset, city: City, building: string) {
  if (wallBuilding(building))
    city.wallHp = Math.min(wallMaximum(state, rules, city), city.wallHp + tierMaximum(rules, 1));
}

export function applySteel(
  state: GameState,
  rules: Ruleset,
  researcher: CivId,
  becameHalfKnown: boolean,
) {
  for (const city of Object.values(state.cities)) {
    const kind = state.civs[city.owner]?.kind;
    if (
      !(kind === 'major'
        ? city.owner === researcher
        : becameHalfKnown && (kind === 'cityState' || kind === 'freeCities')) ||
      !urbanWalls(state, city.owner)
    )
      continue;
    const maximum = wallMaximum(state, rules, city);
    city.wallHp = Math.min(
      maximum,
      city.wallHp + maximum - tierMaximum(rules, wallTier(state, city)),
    );
  }
}

export function clampWalls(state: GameState, rules: Ruleset) {
  for (const city of Object.values(state.cities))
    city.wallHp = Math.min(city.wallHp, wallMaximum(state, rules, city));
}

export function transferCityDefense(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  captured: boolean,
) {
  if (captured) {
    setCityHp(state, ctx, city, combatConstant(ctx.rules, 'CITY_CAPTURE_HP', 100));
    city.wallHp = 0;
    city.lastDamagedTurn = state.meta.turn;
    city.strikeTurn = null;
  } else {
    city.wallHp = Math.min(city.wallHp, wallMaximum(state, ctx.rules, city));
  }
}

function besieged(
  state: Readonly<GameState>,
  rules: Ruleset,
  { owner, tile }: Pick<City, 'owner' | 'tile'>,
) {
  const hostiles = Object.values(state.units).filter(
    (unit) =>
      hostile(state, owner, unit.owner) &&
      ['military', 'ship'].includes(unitSlot(rules, unit.type)),
  );
  return neighbours(state, tile)
    .filter((tile) => isPassable(state, tile))
    .every((tile) =>
      hostiles.some((unit) => {
        if (unit.tile === tile) return true;
        const land = isLand(state, tile);
        return (
          neighbours(state, unit.tile).includes(tile) &&
          (!land || !riverBetween(state, unit.tile, tile)) &&
          unitExertsZoc(rules, unit, land)
        );
      }),
    );
}

export function healCityDefense(state: GameState, ctx: RulesContext<Ruleset>) {
  const { rules } = ctx;
  for (const city of Object.values(state.cities).sort((a, b) => a.owner - b.owner || a.id - b.id)) {
    if (besieged(state, rules, city)) continue;
    city.hp = Math.min(cityMaxHp(rules), city.hp + combatConstant(rules, 'CITY_HEAL', 20));
    if (
      city.lastDamagedTurn !== null &&
      city.lastDamagedTurn > state.meta.turn - combatConstant(rules, 'WALL_REGEN_DELAY', 3)
    )
      continue;
    const maximum = wallMaximum(state, rules, city);
    city.wallHp = Math.min(
      maximum,
      city.wallHp + Math.floor(maximum / combatConstant(rules, 'WALL_REGEN_DIVISOR', 3)),
    );
  }
  for (const district of Object.values(state.districts.byTile)) {
    const city = state.cities[district.city];
    if (
      !city ||
      district.type !== 'dist.encampment' ||
      !district.complete ||
      district.pillaged ||
      besieged(state, rules, { owner: city.owner, tile: district.tile })
    )
      continue;
    district.hp = Math.min(
      encampmentMaxHp(rules),
      district.hp + combatConstant(rules, 'ENCAMPMENT_HEAL', 20),
    );
  }
}

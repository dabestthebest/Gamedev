import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isLand, isPassable, neighbours, riverBetween } from '#rules/map/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { unitSlot } from '#rules/units/placement.ts';

const walls = ['bld.ancient_walls', 'bld.medieval_walls', 'bld.renaissance_walls'];
export const wallBuilding = (id: string) => walls.includes(id);
export const combatConstant = (rules: Ruleset, key: string, fallback: number) =>
  rules.constants.UNIT?.[key] ?? fallback;
export const hostile = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  a !== b &&
  ([a, b].some(
    (id) => state.civs[id]?.kind === 'barbarian' || state.civs[id]?.kind === 'freeCities',
  ) ||
    state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`]?.status === 'war');

export const wallTier = (state: Readonly<GameState>, city: City) =>
  Math.max(
    0,
    ...(state.districts.byTile[city.tile]?.buildings ?? []).map(({ id }) => walls.indexOf(id) + 1),
  );

export function urbanWalls(state: Readonly<GameState>, owner: CivId) {
  const knows = (id: CivId) => state.tech.civs[id]?.known.includes('tech.steel');
  if (state.civs[owner]?.kind === 'major') return knows(owner);
  const majors = state.civs.filter(({ kind, alive }) => kind === 'major' && alive);
  return majors.length > 0 && majors.filter(({ id }) => knows(id)).length * 2 >= majors.length;
}

function tierMaximum(rules: Ruleset, tier: number) {
  const key = ['', 'WALL_HP_ANCIENT', 'WALL_HP_MEDIEVAL', 'WALL_HP_RENAISSANCE'][tier]!;
  return tier === 0 ? 0 : combatConstant(rules, key, tier * 75);
}

export const cityMaxHp = (rules: Ruleset) => combatConstant(rules, 'CITY_MAX_HP', 200);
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

export function applySteel(state: GameState, rules: Ruleset, researcher: CivId) {
  for (const city of Object.values(state.cities)) {
    if (city.owner !== researcher) continue;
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

const zocClasses = new Set([
  'uclass.melee',
  'uclass.anti_cavalry',
  'uclass.light_cavalry',
  'uclass.heavy_cavalry',
  'uclass.recon',
]);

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
        if (unit.embarked || !neighbours(state, unit.tile).includes(tile)) return false;
        const row = rules.records[unit.type];
        if (unitSlot(rules, unit.type) === 'ship') return !isLand(state, tile);
        return (
          isLand(state, tile) &&
          !riverBetween(state, unit.tile, tile) &&
          (zocClasses.has(String(row?.class)) || row?.exertZoc === true)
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

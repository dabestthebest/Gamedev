import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { isLand, neighbours, riverBetween } from '#rules/map/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';

const landSources = new Set([
  'uclass.melee',
  'uclass.anti_cavalry',
  'uclass.light_cavalry',
  'uclass.heavy_cavalry',
  'uclass.recon',
]);

export function atWar(state: Readonly<GameState>, a: CivId, b: CivId) {
  const alwaysHostile = (civ: CivId) => {
    const kind = state.civs[civ]?.kind;
    return kind === 'barbarian' || kind === 'freeCities';
  };
  return (
    a !== b &&
    (alwaysHostile(a) ||
      alwaysHostile(b) ||
      state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`]?.status === 'war')
  );
}

export function unitExertsZoc(rules: Ruleset, unit: Unit, land: boolean) {
  const row = rules.records[unit.type];
  if (row?.domain === 'naval') return !land;
  const cls = row?.class;
  return (
    land &&
    !unit.embarked &&
    typeof cls === 'string' &&
    (landSources.has(cls) || (rules.records[cls]?.military === true && row?.exertZoc === true))
  );
}

export function zocEffect(state: Readonly<GameState>, rules: Ruleset, unit: Unit, tile: TileIndex) {
  const row = rules.records[unit.type];
  const cls = row?.class;
  if (
    unit.type === 'unit.trader' ||
    cls === 'uclass.light_cavalry' ||
    cls === 'uclass.heavy_cavalry' ||
    row?.ignoreZoc === true
  )
    return null;
  const land = isLand(state, tile);
  const sources = neighbours(state, tile).filter(
    (source) => !land || !riverBetween(state, source, tile),
  );
  const covered =
    sources.some((source) => {
      const cityId = state.map.tiles[source]!.city;
      const city = cityId === null ? undefined : state.cities[cityId];
      if (city?.tile === source && atWar(state, unit.owner, city.owner)) return true;
      const district = state.districts.byTile[source];
      if (
        !land ||
        district?.type !== 'dist.encampment' ||
        !district.complete ||
        district.pillaged ||
        district.hp <= 0
      )
        return false;
      const owner = state.cities[district.city]?.owner;
      return owner !== undefined && atWar(state, unit.owner, owner);
    }) ||
    Object.values(state.units).some(
      (source) =>
        sources.includes(source.tile) &&
        atWar(state, unit.owner, source.owner) &&
        unitExertsZoc(rules, source, land),
    );
  if (!covered) return null;
  return row?.domain === 'naval' ||
    (typeof cls === 'string' && rules.records[cls]?.military === true)
    ? 'lock'
    : 'stop';
}

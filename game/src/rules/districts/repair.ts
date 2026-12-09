import { pctOf, round5T10 } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { City, QueueItem } from '#rules/state/types.ts';
import { militaryOccupies } from './sites.ts';

export type RepairItem = Extract<QueueItem, { kind: 'repair' }>;

export function repairStatus(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  { tile, building }: RepairItem,
  earlier: readonly QueueItem[] = [],
) {
  const district = state.districts.byTile[tile];
  if (!district?.complete || district.city !== city.id) return 'invalid';
  if (
    building === null
      ? !district.pillaged
      : !district.buildings.some(({ id, pillaged }) => id === building && pillaged)
  )
    return 'invalid';
  if (militaryOccupies(state, rules, city, tile)) return 'blocked';
  if (
    building !== null &&
    district.pillaged &&
    !earlier.some((item) => item.kind === 'repair' && item.tile === tile && item.building === null)
  )
    return 'blocked';
  return 'ready';
}

export function repairCost(state: Readonly<GameState>, rules: Ruleset, item: RepairItem) {
  const base =
    item.building === null
      ? state.districts.byTile[item.tile]!.cost
      : (rules.records[item.building]!.cost as number);
  return round5T10(pctOf(base, rules.constants.DIST?.REPAIR_COST_PCT ?? 25));
}

export function completeRepair(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  item: RepairItem,
) {
  const { tile, building } = item;
  const district = state.districts.byTile[tile]!;
  const target =
    building === null ? district : district.buildings.find(({ id }) => id === building)!;
  target.pillaged = false;
  ctx.emit(
    { type: 'DistrictRepaired', tile, building },
    { tiles: [tile], civs: [city.owner], global: false },
  );
}

export function repairItems(state: Readonly<GameState>, city: City): RepairItem[] {
  return Object.values(state.districts.byTile)
    .filter((district) => district.city === city.id)
    .flatMap(({ tile, pillaged, buildings }) => [
      ...(pillaged ? [{ kind: 'repair' as const, tile, building: null }] : []),
      ...buildings
        .filter((building) => building.pillaged)
        .map(({ id }) => ({ kind: 'repair' as const, tile, building: id })),
    ]);
}

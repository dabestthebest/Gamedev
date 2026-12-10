import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { isVisible, legalCommands } from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import { cityStateBelowUnitCap } from '#rules/cities/selectors.ts';
import { atWar } from '#rules/movement/selectors.ts';
import { planCity } from './cityPlan.ts';

export function planCityStateProduction(
  state: Readonly<GameState>,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  attempt: (command: Command | undefined) => boolean,
) {
  const { rules } = ctx;
  const { width, tiles } = state.map;
  const hex = (tile: number) => toAxial(tileOffset(tile, width));
  const territory = tiles.flatMap(({ owner }, tile) => (owner === civ ? [hex(tile)] : []));
  const threatened =
    state.civs.some(({ id, kind, alive }) => alive && kind === 'major' && atWar(state, civ, id)) ||
    Object.values(state.units).some(
      ({ owner, tile }) =>
        atWar(state, civ, owner) &&
        isVisible(ctx, civ, tile) &&
        territory.some((owned) => hexDistance(owned, hex(tile)) <= 3),
    );
  const walls = ['bld.ancient_walls', 'bld.medieval_walls', 'bld.renaissance_walls'];
  const strength = (id: string) => {
    const row = rules.records[id];
    return Math.max(Number(row?.cs ?? 0), Number(row?.rs ?? 0));
  };
  for (const city of Object.values(state.cities)) {
    if (city.owner !== civ || city.queue.length) continue;
    const candidates = legalCommands(state, civ, ctx).flatMap((command) =>
      command.type === 'SetQueue' && command.city === city.id && command.items[0]
        ? [{ command, item: command.items[0] }]
        : [],
    );
    const unit = candidates
      .flatMap(({ command, item }) =>
        item.kind === 'unit' ? [{ command, value: strength(item.id) }] : [],
      )
      .sort((a, b) => b.value - a.value)[0];
    if (threatened && cityStateBelowUnitCap(state, rules, civ) && attempt(unit?.command)) continue;
    const wall = walls.flatMap((id) =>
      candidates.filter(({ item }) => item.kind === 'building' && item.id === id),
    )[0];
    if (attempt(wall?.command)) continue;
    const plan = planCity(state, ctx, city);
    const district = candidates.find(
      ({ item }) =>
        item.kind === 'district' &&
        (state.districts.byTile[item.tile]?.city === city.id ||
          plan.some(({ tile, kind }) => tile === item.tile && kind === item.id)),
    );
    if (attempt(district?.command)) continue;
    const building = candidates.find(({ item }) => item.kind === 'building');
    if (attempt(building?.command)) continue;
    attempt(unit?.command);
  }
}

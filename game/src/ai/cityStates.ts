import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { isVisible, legalCommands } from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import { cityStateBelowUnitCap } from '#rules/cities/selectors.ts';
import { atWar } from '#rules/movement/selectors.ts';
import { planCity } from './cityPlan.ts';
import type { aiView } from './view.ts';

export function defendCityState(
  civ: number,
  view: () => ReturnType<typeof aiView>,
  attempt: (command: Command) => boolean,
) {
  const { units, ranged } = view().cityStateTactics();
  units.sort((a, b) => Number(ranged(b.type)) - Number(ranged(a.type)) || a.id - b.id);
  for (const { id } of units) {
    const current = view().cityStateTactics();
    const unit = current.units.find((candidate) => candidate.id === id);
    if (!unit) continue;
    const attacks = current.enemies.flatMap(({ tile, hp, id }) => {
      const command = {
        type: ranged(unit.type) ? 'RangedAttack' : 'MeleeAttack',
        civ,
        unit: unit.id,
        target: tile,
      } as const;
      const result = current.predict(command);
      if (!result || current.defender(tile)?.id !== id || result.expected.attacker.hpAfter <= 0)
        return [];
      return [{ command, hp, id, result }];
    });
    attacks.sort(
      (a, b) =>
        Number(b.result.expected.defender.hpAfter === 0) -
          Number(a.result.expected.defender.hpAfter === 0) ||
        a.hp - b.hp ||
        a.id - b.id,
    );
    if (attacks.some(({ command }) => attempt(command))) continue;
    const toward = (tile: number) =>
      current.enemies.length
        ? Math.min(...current.enemies.map((enemy) => current.hexDistance(tile, enemy.tile)))
        : current.distance(tile);
    const from = toward(unit.tile);
    const best = [...current.reachable(id)]
      .filter(([tile]) => current.distance(tile) <= current.leash && toward(tile) < from)
      .sort(([a], [b]) => toward(a) - toward(b) || a - b)[0];
    if (best) attempt({ type: 'MoveUnit', civ, unit: id, path: best[1].path });
  }
}

export function matchesCityStateFocus(focus: GameState['ai'][number]['focus'], type: unknown) {
  return (
    (focus === 'science' && type === 'scientific') ||
    (focus === 'culture' && type === 'cultural') ||
    (focus === 'domination' && (type === 'militaristic' || type === 'industrial'))
  );
}

export function planCityStateDiplomacy(
  civ: number,
  view: () => ReturnType<typeof aiView>,
  attempt: (command: Command) => boolean,
) {
  const initial = view().cityStateDiplomacy();
  for (let remaining = initial.unspent; remaining > 0; remaining--) {
    const { candidates, tuning, keep, tierTwo, tierThree, questBonus, focus } =
      view().cityStateDiplomacy();
    if (keep === undefined) throw new Error('Missing AI difficulty profile for envoys');
    if (remaining <= keep && candidates.some((row) => row.suzerain === civ && row.margin <= 1))
      break;
    const scored = candidates.map((row) => {
      const next = row.count + 1;
      const match = matchesCityStateFocus(focus ?? null, row.type);
      const value =
        (row.count === 0 ? tuning.ENVOY_SCORE_FIRST! : 0) +
        (next === tierTwo ? tuning.ENVOY_SCORE_TIER_3! : 0) +
        (next === tierThree ? tuning.ENVOY_SCORE_TIER_6! : 0) +
        (row.suzerain !== civ && row.margin === 1 ? tuning.ENVOY_SCORE_SUZERAIN! : 0) +
        (row.suzerain === civ && row.margin <= 1 ? tuning.ENVOY_SCORE_CONTEST! : 0);
      return {
        id: row.id,
        registryOrder: row.registryOrder,
        score:
          value * (match ? tuning.ENVOY_FOCUS_MULT! : 100) +
          (row.far ? tuning.ENVOY_SCORE_FAR! * 100 : 0) +
          (row.routeQuest ? questBonus * 100 : 0),
      };
    });
    scored.sort((a, b) => b.score - a.score || a.registryOrder - b.registryOrder || a.id - b.id);
    if (!scored.some(({ id }) => attempt({ type: 'SendEnvoy', civ, cityState: id, count: 1 })))
      break;
  }
}

export function planCityStateLevies(
  civ: number,
  view: () => ReturnType<typeof aiView>,
  purchase: (command: Extract<Command, { type: 'LevyMilitary' }>) => boolean,
) {
  for (const { id } of view().cityStateDiplomacy().candidates) {
    const current = view().cityStateDiplomacy();
    const row = current.candidates.find((candidate) => candidate.id === id);
    if (
      row?.suzerain === civ &&
      row.targetNearby &&
      current.gold - current.levyCost(id) >= current.reserve
    )
      purchase({ type: 'LevyMilitary', civ, cityState: id });
  }
}

export function strikeWithFreeCities(
  view: ReturnType<typeof aiView>,
  attempt: (command: Command) => boolean,
) {
  const fired = new Set<number>();
  for (const { command } of view.freeCityStrikes()) {
    if (!fired.has(command.city) && attempt(command)) fired.add(command.city);
  }
}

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

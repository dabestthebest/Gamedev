import {
  campGold,
  isVisible,
  predict,
  publicAvailableMoments,
  referenceUnitRoute,
  siegeCityStrength,
  unitDefender,
  unitSlot,
  validateCommand,
} from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import { pillageValue } from './pillage.ts';
import type { aiView } from './view.ts';
import type { AIDebugInfo } from './debug.ts';

type View = ReturnType<typeof aiView>;
type Context = Parameters<typeof aiView>[2];
type Unit = GameState['units'][number];
type District = GameState['districts']['byTile'][number];
type Attack = Extract<Command, { type: 'MeleeAttack' | 'RangedAttack' }>;
type Attempt = (command: Command | undefined) => boolean;

function battlefield(ctx: Context, civ: number, view: View) {
  const { rules } = ctx;
  const cls = (unit: Unit) => rules.records[unit.type]?.class;
  const line = (unit: Unit) => ['uclass.melee', 'uclass.anti_cavalry'].includes(String(cls(unit)));
  const siege = (unit: Unit) => cls(unit) === 'uclass.siege';
  const ranged = (unit: Unit) =>
    siege(unit) || ['uclass.ranged', 'uclass.naval_ranged'].includes(String(cls(unit)));
  const military = (unit: Unit) => ['military', 'ship'].includes(unitSlot(rules, unit.type));
  const visible = (tile: number) => isVisible(ctx, civ, tile);
  const { hostile } = view.automation;
  const attack = (unit: Unit, target: number): Attack => ({
    type: ranged(unit) ? 'RangedAttack' : 'MeleeAttack',
    civ,
    unit: unit.id,
    target,
  });
  const reserved = new Set(view.cities.map(({ id }) => view.memory?.numbers[`garrison.${id}`]));
  const garrison = (unit: Unit) => reserved.has(unit.id) || view.management.isGarrison(unit);
  return { line, siege, ranged, military, visible, hostile, attack, garrison };
}

export function planCamp(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  view: View,
  numbers: Record<string, number>,
  debug?: AIDebugInfo['tactics'],
) {
  const previous = numbers.campTarget;
  delete numbers.campTarget;
  const result = new Map<number, number>();
  if (view.memory?.posture === 'defend' || !view.cities.length) return result;
  const { rules } = ctx;
  const { distance, ownUnits } = view.automation;
  const { military, ranged, attack, garrison } = battlefield(ctx, civ, view);
  const t = rules.constants.AIOPERATIONS!;
  const available = ownUnits().filter(
    (u) =>
      military(u) &&
      !u.embarked &&
      unitSlot(rules, u.type) === 'military' &&
      !garrison(u) &&
      view.memory?.numbers['operation.scout'] !== u.id &&
      !view.memory?.operation?.units.includes(u.id),
  );
  const moment = publicAvailableMoments(state, ctx, civ).find(
    ({ id }) => id === 'moment.camp_destroyed',
  );
  const value =
    campGold(rules, view.management.era()) / 10 +
    Number(moment?.score ?? 0) * rules.constants.AI!.LUMP_TURNS! +
    t.CAMP_SOURCE_VALUE!;
  const options = view.automation
    .knownCamps()
    .flatMap(({ tile, guard }) => {
      const near = Math.min(...view.cities.map((city) => distance(city.tile, tile)));
      if (near > t.CAMP_CLEAR_RANGE!) return [];
      const assigned = available
        .flatMap((unit) => {
          const range = Number(rules.records[unit.type]?.range ?? 1);
          const goals = ranged(unit)
            ? state.map.tiles.flatMap((_, at) => {
                const gap = distance(at, tile);
                return gap > 0 && gap <= range ? [at] : [];
              })
            : guard
              ? view.automation.neighbours(tile)
              : [tile];
          const route = referenceUnitRoute(state, ctx, civ, unit.type, unit.tile, goals, {
            maxTurns: t.MARCH_MAX_TURNS!,
            landOnly: true,
          });
          return route ? [{ unit, turns: route.turns }] : [];
        })
        .sort((a, b) => a.turns - b.turns || a.unit.id - b.unit.id);
      const first = assigned.find(({ unit }) => ranged(unit));
      const committed = (first ? [first, ...assigned.filter((entry) => entry !== first)] : assigned)
        .slice(0, t.CAMP_CLEAR_UNITS!)
        .map(({ unit }) => unit);
      let hp = guard?.hp ?? 0;
      let loss = 0;
      for (const unit of committed.toSorted((a, b) => Number(ranged(b)) - Number(ranged(a)))) {
        if (!guard || hp <= 0) break;
        const scratch = { ...state, units: { ...state.units, [guard.id]: { ...guard, hp } } };
        const estimate = predict(scratch, ctx, attack(unit, tile));
        if (!estimate) continue;
        hp = estimate.expected.defender.hpAfter;
        const cost = Number(rules.records[unit.type]?.cost ?? 0) / 10;
        const lostPct =
          estimate.expected.attacker.hpAfter === 0 ? 100 : estimate.expected.attacker.damage;
        loss += Math.floor((cost * 4 * lostPct) / 100);
      }
      const quests = Object.values(state.cityStates.states).filter(
        ({ quests }) =>
          quests[civ]?.kind === 'quest.clear_camp' && quests[civ]?.target === String(tile),
      ).length;
      const score = value + quests * 40 * rules.constants.CS!.CS_QUEST_ENVOYS! - loss;
      return score > 0 ? [{ tile, near, score, committed, loss }] : [];
    })
    .sort((a, b) => b.score - a.score || a.near - b.near || a.tile - b.tile);
  const best = options.find(({ tile }) => tile === previous) ?? options[0];
  if (best) {
    if (debug) debug.camp = { tile: best.tile, value: best.score, expectedLoss: best.loss };
    numbers.campTarget = best.tile;
    best.committed.forEach(({ id }) => result.set(id, best.tile));
  }
  return result;
}

export function attackWithTactics(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  view: View,
  attempt: Attempt,
  debug?: AIDebugInfo['tactics'],
) {
  const { rules } = ctx;
  const { distance, ownUnits, hostileMilitary } = view.automation;
  const f = battlefield(ctx, civ, view);
  const t = rules.constants.AIOPERATIONS!;
  const minScore = rules.constants.AI!.ATTACK_MIN_SCORE!;
  const ship = (unit: Unit) => unitSlot(rules, unit.type) === 'ship';
  const op = view.memory?.operation;
  const gathering = (unit: Unit) => op?.stage === 'gather' && op.units.includes(unit.id);
  const landing = (unit: Unit) =>
    op?.kind === 'landing' && op.stage !== 'siege' && op.units.includes(unit.id);
  const cities = () =>
    Object.values(state.cities).filter(({ owner, tile }) => f.hostile(owner) && f.visible(tile));
  const encampments = () =>
    Object.values(state.districts.byTile).filter(
      ({ city, tile, type, complete, pillaged, hp }) =>
        type === 'dist.encampment' &&
        complete &&
        !pillaged &&
        hp > 0 &&
        f.visible(tile) &&
        f.hostile(state.cities[city]?.owner ?? civ),
    );
  const own = () =>
    ownUnits()
      .filter(
        (unit) =>
          f.military(unit) &&
          !(ship(unit) && unit.hp < t.SHIP_RETREAT_HP!) &&
          view.memory?.numbers['operation.scout'] !== unit.id &&
          (!gathering(unit) || f.ranged(unit) || (landing(unit) && ship(unit))) &&
          (!landing(unit) || ship(unit)),
      )
      .sort((a, b) => a.id - b.id);
  const acted = new Set<number>();
  const capture = () => {
    for (const city of cities().filter(({ hp }) => hp === 0))
      for (const unit of own())
        if (
          !landing(unit) &&
          !f.ranged(unit) &&
          !acted.has(unit.id) &&
          !unit.attacksThisTurn &&
          distance(unit.tile, city.tile) === 1 &&
          attempt({ type: 'MeleeAttack', civ, unit: unit.id, target: city.tile })
        ) {
          acted.add(unit.id);
          break;
        }
  };
  const strikes = [
    ...view.cities
      .filter(({ wallHp }) => wallHp > 0)
      .map(({ id, tile }) => ({
        tile,
        command: (target: number) => ({ type: 'CityStrike', civ, city: id, target }) as const,
      })),
    ...Object.values(state.districts.byTile)
      .filter(
        ({ city, type, complete, pillaged, hp }) =>
          state.cities[city]?.owner === civ &&
          type === 'dist.encampment' &&
          complete &&
          !pillaged &&
          hp > 0,
      )
      .map(({ tile }) => ({
        tile,
        command: (target: number) =>
          ({ type: 'EncampmentStrike', civ, district: tile, target }) as const,
      })),
  ];
  capture();
  for (const site of strikes) {
    const choices = hostileMilitary()
      .flatMap((unit) => {
        const command = site.command(unit.tile);
        const p = predict(state, ctx, command);
        if (!p) return [];
        const score =
          p.kill === 'certain'
            ? t.STRIKE_KILL_SCORE!
            : p.expectedDamage +
              30 * Number(f.siege(unit)) +
              20 * Number(distance(unit.tile, site.tile) === 1) +
              10 * Number(unit.hp < 50);
        return [{ command, score, id: unit.id }];
      })
      .sort((a, b) => b.score - a.score || a.id - b.id);
    if (attempt(choices[0]?.command)) capture();
  }
  const run = (command: Attack) => {
    if (!attempt(command)) return;
    acted.add(command.unit);
    capture();
  };
  const unitPlan = (unit: Unit, tile: number) => {
    const command = f.attack(unit, tile);
    const p = predict(state, ctx, command);
    return p ? { command, unit, p } : undefined;
  };
  const targets = hostileMilitary()
    .filter((target) => own().some((unit) => !ship(unit) && unitPlan(unit, target.tile)))
    .sort((a, b) => a.hp - b.hp || Number(f.siege(b)) - Number(f.siege(a)) || a.id - b.id);
  for (const target of targets.slice(0, t.AI_KILL_TARGETS_MAX!)) {
    if (!state.units[target.id] || cities().some(({ tile }) => tile === target.tile)) continue;
    const choices = own()
      .filter((unit) => !ship(unit) && !acted.has(unit.id))
      .flatMap((unit) => unitPlan(unit, target.tile) ?? [])
      .sort(
        (a, b) =>
          Number(f.ranged(b.unit)) - Number(f.ranged(a.unit)) ||
          b.p.expectedDamage - a.p.expectedDamage ||
          a.unit.id - b.unit.id,
      )
      .slice(0, t.AI_ATTACKERS_MAX!);
    let hp = state.units[target.id]!.hp;
    const commit = [];
    for (const plan of choices) {
      commit.push(plan.command);
      if (
        plan.command.type === 'MeleeAttack' &&
        plan.p.expected.attacker.damage >= plan.unit.hp - t.KILL_SAFETY!
      )
        break;
      hp -= plan.p.expectedDamage;
      if (hp <= 0) break;
    }
    if (hp <= 0) debug?.kills.push({ target: target.tile, commands: commit });
    if (hp <= 0)
      for (const command of commit) {
        if (!state.units[target.id]) break;
        run(command);
      }
  }
  for (const unit of own().sort((a, b) => Number(f.siege(b)) - Number(f.siege(a)) || a.id - b.id)) {
    if ((gathering(unit) && !landing(unit)) || acted.has(unit.id) || !state.units[unit.id])
      continue;
    const enemies = hostileMilitary();
    const targets = new Map<number, GameState['cities'][number] | Unit | District>();
    for (const { tile } of enemies) {
      if (targets.has(tile)) continue;
      const defender = unitDefender(state, rules, tile, civ);
      if (defender) targets.set(tile, defender);
    }
    for (const district of encampments()) targets.set(district.tile, district);
    for (const city of cities()) targets.set(city.tile, city);
    const choices = [...targets]
      .flatMap(([tile, target]) => {
        if (landing(unit) && (!('embarked' in target) || !ship(target))) return [];
        const option = unitPlan(unit, tile);
        if (!option) return [];
        const { p, command } = option;
        const taken = p.expected.attacker.damage;
        if (taken >= unit.hp) return [];
        const melee = command.type === 'MeleeAttack';
        if (
          ship(unit) &&
          melee &&
          !('embarked' in target && target.embarked) &&
          ('wallHp' in target || 'builtAs' in target || p.expected.defender.hpAfter > 0)
        )
          return [];
        let score: number;
        if ('wallHp' in target || 'builtAs' in target) {
          const friends = own().filter((other) => other.id !== unit.id);
          if (
            melee &&
            2 * taken >= unit.hp &&
            friends.filter((u) => distance(u.tile, tile) <= 3).length < t.MELEE_CITY_FRIENDS!
          )
            return [];
          if (melee && 'wallHp' in target && target.wallHp > 0) {
            const support = friends.filter(
              (u) =>
                f.siege(u) &&
                (op?.units.includes(unit.id)
                  ? op.units.includes(u.id)
                  : distance(u.tile, tile) <= 3),
            );
            const bombarded = state.log.entries.some(
              (e) =>
                e.type === 'CombatResolved' &&
                e.turn === state.meta.turn &&
                e.kind === 'bombard' &&
                e.defender.kind === 'city' &&
                e.defender.id === target.id &&
                support.some(({ id }) => id === e.attacker.id),
            );
            if (
              !f.line(unit) ||
              siegeCityStrength(state, ctx, civ, target.id)?.wallTier !== 1 ||
              (support.length && !bombarded)
            )
              return [];
          }
          const maxHp =
            'wallHp' in target
              ? (rules.constants.UNIT?.CITY_MAX_HP ?? 200)
              : (rules.constants.UNIT?.ENCAMPMENT_MAX_HP ?? 100);
          score =
            100 +
            100 * Number(f.siege(unit)) +
            10 * Number(!melee) -
            ((100 * target.hp) / maxHp - 60) / 2 +
            15 * friends.filter((u) => distance(u.tile, tile) <= 2).length -
            5 * enemies.filter((u) => distance(u.tile, tile) <= 2).length;
        } else {
          const hit = state.log.entries.some(
            (e) =>
              e.type === 'CombatResolved' &&
              e.turn === state.meta.turn &&
              e.defender.kind === 'unit' &&
              e.defender.id === target.id &&
              e.attacker.civ === civ,
          );
          const moves =
            rules.records[unit.type]?.class === 'uclass.light_cavalry' ||
            unit.promotions.some((id) => {
              const effects = rules.records[id]?.effects as
                { kind: string; params: { flag?: string }; when: unknown[] }[] | undefined;
              return effects?.some(
                ({ kind, params, when }) =>
                  kind === 'capability.flag' && params.flag === 'moveAfterAttack' && !when.length,
              );
            })
              ? Math.max(0, unit.moves - (rules.constants.UNIT?.ATTACK_COST_MOVE_AFTER ?? 4))
              : 0;
          score =
            200 -
            target.hp +
            p.expectedDamage -
            taken +
            100 * Number(p.expected.defender.hpAfter === 0) +
            30 * Number(hit) +
            5 * Math.floor(moves / 4);
        }
        if (ship(unit) && !melee) score = p.expectedDamage;
        return ship(unit) || score > minScore
          ? [{ command, score, id: 'id' in target ? target.id : tile }]
          : [];
      })
      .sort((a, b) => b.score - a.score || a.id - b.id);
    if (choices[0]) {
      debug?.attacks.push(choices[0]);
      run(choices[0].command);
    }
  }
  return acted;
}

export function positionWithTactics(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  view: View,
  numbers: Record<string, number>,
  camp: ReadonlyMap<number, number>,
  acted: ReadonlySet<number>,
  attempt: Attempt,
  debug?: AIDebugInfo['tactics'],
) {
  const { rules } = ctx;
  const t = rules.constants.AIOPERATIONS!;
  const f = battlefield(ctx, civ, view);
  const { distance, ownUnits, hostileMilitary, reachable } = view.automation;
  const op = view.memory?.operation;
  const enemy = hostileMilitary();
  const nearest = (tile: number, targets: number[]) =>
    targets.toSorted((a, b) => distance(tile, a) - distance(tile, b) || a - b)[0];
  const homes = view.cities.map(({ tile }) => tile);
  const troops = ownUnits().filter(
    (unit) => f.military(unit) && view.memory?.numbers['operation.scout'] !== unit.id,
  );
  const threatened = new Set(
    rules.constants.AIPLANNING
      ? view
          .strategy()
          .threat.filter(({ threatened }) => threatened)
          .map(({ city }) => city)
      : [],
  );
  const support = view.cities.filter(
    ({ id }) => threatened.has(id) || (id === view.capital && view.automation.metHostile()),
  );
  const supporters = new Map<number, number>();
  for (const city of support) {
    const free = troops.filter(
      (unit) =>
        unitSlot(rules, unit.type) === 'military' &&
        !f.garrison(unit) &&
        !camp.has(unit.id) &&
        !op?.units.includes(unit.id) &&
        !supporters.has(unit.id),
    );
    const adjacent = free.filter((unit) => distance(unit.tile, city.tile) === 1);
    const choice = (adjacent.length ? adjacent : free).sort(
      (a, b) =>
        Number(f.ranged(b)) - Number(f.ranged(a)) ||
        distance(a.tile, city.tile) - distance(b.tile, city.tile) ||
        a.id - b.id,
    )[0];
    if (choice) supporters.set(choice.id, city.tile);
  }
  const quality = (unit: Unit) => Number(rules.records[unit.type]?.cs ?? 0) * unit.hp;
  for (const tile of homes) {
    const current = troops.find((unit) => unit.tile === tile && f.line(unit));
    if (!current || acted.has(current.id)) continue;
    const better = troops
      .filter(
        (u) =>
          f.line(u) &&
          !f.garrison(u) &&
          !acted.has(u.id) &&
          !op?.units.includes(u.id) &&
          !camp.has(u.id) &&
          distance(u.tile, tile) === 1 &&
          quality(u) > quality(current),
      )
      .sort((a, b) => quality(b) - quality(a) || a.id - b.id);
    better.some((u) => attempt({ type: 'SwapUnits', civ, unit: current.id, other: u.id }));
  }
  const missing = () =>
    homes.filter((tile) => !troops.some((unit) => unit.tile === tile && f.line(unit)));
  const closerToEnemy = (unit: Unit) =>
    Math.min(...enemy.map(({ tile }) => distance(unit.tile, tile)));
  for (const unit of troops.toSorted(
    (a, b) => closerToEnemy(a) - closerToEnemy(b) || a.id - b.id,
  )) {
    if (acted.has(unit.id) || f.garrison(unit) || unitSlot(rules, unit.type) === 'ship') continue;
    const inOperation = op?.units.includes(unit.id);
    if (inOperation && op?.stage !== 'siege') continue;
    const campTile = camp.get(unit.id);
    const objective = inOperation
      ? numbers['operation.tile']
      : (campTile ??
        supporters.get(unit.id) ??
        (view.memory?.posture === 'defend'
          ? nearest(
              unit.tile,
              homes.filter((tile) =>
                enemy.some(
                  (u) => distance(u.tile, tile) <= (rules.constants.AIPLANNING?.DEFEND_RADIUS ?? 4),
                ),
              ),
            )
          : undefined) ??
        (f.line(unit) ? nearest(unit.tile, missing()) : undefined));
    const danger = view.dangerTo(unit, unit.tile);
    const retreatKey = `retreat.${unit.id}`;
    const committed = inOperation || campTile !== undefined || supporters.has(unit.id);
    if (!committed && unit.hp < t.RETREAT_HP! && danger > 0) numbers[retreatKey] = 1;
    if (unit.hp >= t.HEAL_TARGET_HP!) delete numbers[retreatKey];
    const retreat = !committed && numbers[retreatKey] === 1;
    if (retreat && danger === 0) continue;
    const pillage: Command = { type: 'Pillage', civ, unit: unit.id, tile: unit.tile };
    const ground = state.map.tiles[unit.tile]!;
    const canPillage =
      !unit.embarked &&
      (op?.targetCity == null || ground.city !== op.targetCity) &&
      validateCommand(state, pillage, ctx).ok;
    if (canPillage && unit.hp <= t.PILLAGE_HEAL_HP! && attempt(pillage)) continue;
    const range = Number(rules.records[unit.type]?.range ?? 1);
    const ideal = (tile: number) =>
      objective === undefined
        ? 0
        : supporters.has(unit.id)
          ? Math.abs(distance(tile, objective) - 1)
          : inOperation || (campTile !== undefined && f.ranged(unit))
            ? Math.abs(distance(tile, objective) - range)
            : distance(tile, objective);
    const weight = f.ranged(unit)
      ? t.POS_K_RANGED!
      : unit.hp < 50
        ? t.POS_K_WOUNDED!
        : t.POS_K_HEALTHY!;
    const score = (tile: number, threat: number) => {
      const { relief } = state.map.tiles[tile]!;
      const feature = view.automation.known(tile)?.feature;
      const terrain =
        3 * Number(relief === 'hills') +
        3 * Number(feature === 'feat.woods' || feature === 'feat.rainforest') -
        2 * Number(feature === 'feat.marsh' || feature === 'feat.floodplains');
      return (
        -t.POS_DIST_W! * ideal(tile) +
        (t.POS_DEFENCE_W! * terrain) / 3 -
        (weight * threat) / 100 +
        t.POS_RANGED_BONUS! *
          Number(
            f.ranged(unit) &&
              enemy.some((u) => distance(tile, u.tile) <= range) &&
              !enemy.some((u) => !f.ranged(u) && distance(tile, u.tile) === 1),
          ) +
        t.POS_MELEE_FRIEND! *
          troops.filter((u) => u.id !== unit.id && !f.ranged(u) && distance(tile, u.tile) === 1)
            .length
      );
    };
    const evacuate = (tile: number) => Math.min(...homes.map((home) => distance(home, tile)));
    if (!retreat && objective === undefined && danger === 0 && !enemy.length) {
      if (canPillage && pillageValue(state, ctx, pillage, view.religionWeight) > 0)
        attempt(pillage);
      continue;
    }
    const choices = [...reachable(unit.id)]
      .flatMap(([tile, { path }]) => {
        const threat = view.dangerTo(unit, tile);
        return !path.length || !view.naval.safeWaterEnd(unit, tile)
          ? []
          : [{ tile, path, threat, score: score(tile, threat) }];
      })
      .sort(
        (a, b) =>
          (retreat
            ? a.threat - b.threat || evacuate(a.tile) - evacuate(b.tile)
            : b.score - a.score) || a.tile - b.tile,
      );
    const next = choices[0];
    if (next) debug?.positions.push({ unit: unit.id, tile: next.tile, score: next.score });
    if (
      next &&
      (retreat
        ? next.threat < danger ||
          (next.threat === danger && evacuate(next.tile) < evacuate(unit.tile))
        : next.score > score(unit.tile, danger) ||
          (f.line(unit) && next.tile === objective && missing().includes(next.tile)))
    )
      if (attempt({ type: 'MoveUnit', civ, unit: unit.id, path: next.path })) continue;
    if (canPillage && pillageValue(state, ctx, pillage, view.religionWeight) > 0) attempt(pillage);
  }
}

import { AI_POWER_X100 } from '#core/_generated/tables.ts';
import { hexDistance, tileNeighbour, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  captureLoyaltyPreview,
  isVisible,
  reachablePaths,
  referenceUnitRoute,
  relationship,
  siegeCityStrength,
  validateCommand,
  warRecord,
} from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import { simulateSiege } from './siege.ts';
import type { aiView } from './view.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type Memory = GameState['ai'][number];
type Operation = NonNullable<Memory['operation']>;
type Unit = GameState['units'][number];
type Queue = Extract<Command, { type: 'SetQueue' }>;
type Train = Extract<Queue['items'][number], { kind: 'unit' }>['id'];
type Attempt = (command: Command | undefined) => boolean;

const classes = [
  ['uclass.melee', 'uclass.anti_cavalry'],
  ['uclass.ranged'],
  ['uclass.siege'],
  ['uclass.light_cavalry', 'uclass.heavy_cavalry'],
];
const modernEraIndex = 5;

function geography(state: Readonly<GameState>) {
  const { width, height } = state.map;
  const axial = (tile: number) => toAxial(tileOffset(tile, width));
  const distance = (a: number, b: number) => hexDistance(axial(a), axial(b));
  const neighbours = (tile: number) =>
    ([0, 1, 2, 3, 4, 5] as const)
      .map((dir) => tileNeighbour(tile, dir, width, height))
      .filter((at) => at !== null);
  return { distance, neighbours };
}

export function planLandOperation(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  memory: Memory,
  era: number,
  view?: ReturnType<typeof aiView>,
  onGathered?: () => void,
  observeSiege?: (result: ReturnType<typeof simulateSiege>) => void,
) {
  const { rules } = ctx;
  const t = rules.constants.AIOPERATIONS!;
  const turn = state.meta.turn;
  const op = memory.operation;
  if (memory.posture === 'defend' || op?.kind === 'landing') return [];
  const visible = (tile: number) => isVisible(ctx, civ, tile);
  const { distance, neighbours } = geography(state);
  const own = state.civs[civ]!;
  const homes = Object.values(state.cities).filter(({ owner }) => owner === civ);
  const homeTiles = new Set(homes.map(({ tile }) => tile));
  const reserved = new Set(homes.map(({ id }) => memory.numbers[`garrison.${id}`]));
  const group = (type: string) =>
    classes.findIndex((list) => list.includes(String(rules.records[type]?.class)));
  const visibleUnits = Object.values(state.units).filter(
    ({ tile, owner }) => owner === civ || visible(tile),
  );
  const field = visibleUnits.filter(
    (unit) =>
      unit.owner === civ &&
      !unit.embarked &&
      group(unit.type) >= 0 &&
      !reserved.has(unit.id) &&
      !(group(unit.type) === 0 && homeTiles.has(unit.tile)),
  );
  const power = (units: readonly Unit[]) =>
    units.reduce(
      (sum, unit) =>
        sum +
        Math.floor(((AI_POWER_X100[Number(rules.records[unit.type]?.cs)] ?? 0) * unit.hp) / 100),
      0,
    );
  const war = (target: number) => warRecord(state, civ, target);
  const support = (target: number) => {
    const current = war(target);
    if (!current) return undefined;
    const partner = current.jointPartners[civ];
    if (partner != null && current.since < turn) return partner;
    return state.civs.find(({ id, alive }) => {
      const relation = relationship(state, rules, civ, id);
      return (
        alive &&
        (relation?.allianceLevel || relation?.defensivePact) &&
        warRecord(state, id, target)
      );
    })?.id;
  };
  const supportTarget =
    memory.posture === 'peace' && !op
      ? state.civs.find(({ id }) => support(id) !== undefined)?.id
      : undefined;
  const target = op?.target ?? memory.warTarget ?? supportTarget;
  if (target == null) return [];
  const ally = support(target);
  const end = () => {
    memory.operation = null;
    memory.warTarget = null;
    memory.plannedWar = null;
    memory.posture = 'peace';
    memory.postureSince = turn;
    memory.numbers['slot.siege'] = 0;
    memory.numbers['slot.line'] = 0;
    delete memory.timers.slotRaise;
    return [];
  };
  if (op?.kind === 'supportAlly' && ally === undefined) return end();
  const train: Queue[][] = classes.map(() => []);
  for (const id of (rules.order.unit ?? []) as Train[]) {
    const slot = group(id);
    if (slot < 0) continue;
    for (const city of homes) {
      const command: Queue = {
        type: 'SetQueue',
        civ,
        city: city.id,
        items: [{ kind: 'unit', id }],
        repeat: false,
      };
      if (validateCommand(state, command, ctx).ok) train[slot]!.push(command);
    }
  }
  const itemType = (queue: Queue) => (queue.items[0] as { id: Train }).id;
  const strength = (type: string) =>
    Number(rules.records[type]?.bombard ?? rules.records[type]?.rs ?? rules.records[type]?.cs ?? 0);
  for (const queues of train)
    queues.sort(
      (a, b) =>
        strength(itemType(b)) - strength(itemType(a)) ||
        (itemType(a) < itemType(b) ? -1 : itemType(a) > itemType(b) ? 1 : 0) ||
        a.city - b.city,
    );
  const reference = train[2]?.[0] ?? train[0]?.[0];
  const free = state.civs[target]?.kind === 'freeCities';
  const openWar = !!war(target) || free;
  const known = new Map<number, { id: number; tile: number }>();
  for (const [tile, seen] of Object.entries(own.seen)) {
    if (
      seen.owner === target &&
      seen.city !== null &&
      seen.cityPopulation !== null &&
      !visible(Number(tile))
    )
      known.set(seen.city, { id: seen.city, tile: Number(tile) });
  }
  for (const city of Object.values(state.cities))
    if (city.owner === target && visible(city.tile)) known.set(city.id, city);
  const original = op?.targetCity == null ? undefined : known.get(op.targetCity);
  const previousTile = memory.numbers['operation.tile'];
  const targetGone = !!op && !original && previousTile !== undefined && visible(previousTile);
  const targetRoute = (type: Train, from: number, to: number) =>
    referenceUnitRoute(state, ctx, civ, type, from, neighbours(to), {
      maxTurns: t.MARCH_MAX_TURNS!,
      warTarget: target,
      landOnly: true,
    });
  const choose = (from?: number) =>
    [...known.values()]
      .flatMap(({ id, tile }) => {
        if (!reference || (from !== undefined && distance(from, tile) > t.RETARGET_RANGE!))
          return [];
        const rallies = (from === undefined ? [...homeTiles] : [from])
          .flatMap((rally) => {
            const route = targetRoute(itemType(reference), rally, tile);
            return route ? [{ rally, turns: route.turns }] : [];
          })
          .sort((a, b) => a.turns - b.turns || a.rally - b.rally);
        const route =
          from === undefined &&
          !rallies.length &&
          view &&
          !homes.some(
            (home) => state.map.tiles[home.tile]!.landmass === state.map.tiles[tile]!.landmass,
          )
            ? view.landing(tile)
            : undefined;
        const best =
          rallies[0] ?? (route && { rally: route.port, turns: Math.ceil(route.length / 2) + 2 });
        if (!best) return [];
        const defense = siegeCityStrength(state, ctx, civ, id);
        const city = defense ? state.cities[id] : undefined;
        const change = city
          ? captureLoyaltyPreview(state, ctx, id, civ)?.changeGarrisoned
          : undefined;
        const score =
          100 -
          3 * best.turns -
          2 *
            ((defense?.base ?? 0) +
              (city?.wallHp
                ? defense!.wallTier * (rules.constants.UNIT?.WALL_CS_PER_TIER ?? 3)
                : 0) -
              (train[0]?.[0] ? strength(itemType(train[0][0])) : 0)) +
          30 * Number(memory.focus === 'domination' && id === state.civs[target]?.originalCapital) +
          15 * Number(change !== undefined && change >= 0) -
          20 *
            Number(
              change !== undefined &&
                change <= 10 * rules.constants.AIPLANNING!.RAZE_LOYALTY_CHANGE!,
            ) +
          20 * Number(memory.numbers.denialCity === id) +
          10 * Number(city?.wallHp === 0) +
          15 * Number(city?.founder === civ);
        const allyDistance =
          ally === undefined
            ? 0
            : Math.min(
                ...state.map.tiles.flatMap((cell, at) =>
                  (visible(at) ? cell.owner : own.seen[at]?.owner) === ally
                    ? [distance(tile, at)]
                    : [],
                ),
              );
        return [{ id, tile, ...best, score, allyDistance, landing: !!route }];
      })
      .sort((a, b) => a.allyDistance - b.allyDistance || b.score - a.score || a.id - b.id)[0];
  const forecast = (id: number, units: readonly Unit[]) => {
    const defense = siegeCityStrength(state, ctx, civ, id);
    if (!defense) return null;
    const { tile, hp, wallHp } = state.cities[id]!;
    const waterNeighbours = neighbours(tile).filter(
      (at) =>
        (visible(at) || own.seen[at]) &&
        ['ter.coast', 'ter.ocean'].includes(state.map.tiles[at]!.terrain),
    ).length;
    const defenders = visibleUnits.filter(
      ({ owner, tile: at, type }) =>
        (owner === target || !!war(owner)) &&
        owner !== civ &&
        distance(tile, at) <= 2 &&
        rules.records[String(rules.records[type]?.class)]?.military === true,
    );
    const result = simulateSiege(
      rules,
      { ...defense, hp, wallHp, waterNeighbours },
      units,
      defenders,
    );
    observeSiege?.(result);
    return result;
  };
  const passes = (result: ReturnType<typeof forecast>) =>
    result?.captureTurn != null && result.losses <= t.SIEGE_MAX_LOSSES!;
  let current: Operation;
  if (!op) {
    if (memory.posture !== 'buildup' && supportTarget === undefined) return [];
    const selected = choose();
    if (!selected || selected.turns > t.MARCH_MAX_TURNS!) return [];
    current = {
      kind: selected.landing ? 'landing' : supportTarget === undefined ? 'siege' : 'supportAlly',
      target,
      targetCity: selected.id,
      stage: 'gather',
      units: [],
      rally: selected.rally,
      started: turn,
      startPower: 0,
      lastProgressTurn: turn,
    };
    memory.warTarget = target;
    memory.numbers['operation.tile'] = selected.tile;
  } else {
    let survivors = field.filter(({ id }) => op.units.includes(id));
    current = { ...op };
    if (targetGone) {
      const captured = op.targetCity === null ? undefined : state.cities[op.targetCity];
      if (
        captured?.owner === civ &&
        captured.acquired.from === target &&
        ['captured', 'returned'].includes(captured.acquired.how)
      ) {
        const garrison = visibleUnits
          .filter(({ owner, type, embarked }) => owner === civ && !embarked && group(type) === 0)
          .filter(
            ({ id, tile }) => tile === captured.tile || survivors.some((unit) => unit.id === id),
          )
          .sort(
            (a, b) =>
              distance(a.tile, captured.tile) - distance(b.tile, captured.tile) || a.id - b.id,
          )[0];
        if (garrison) {
          memory.numbers[`garrison.${captured.id}`] = garrison.id;
          survivors = survivors.filter(({ id }) => id !== garrison.id);
        }
      }
      const next = choose(previousTile);
      if (!next || !passes(forecast(next.id, survivors))) return end();
      current = {
        ...current,
        units: survivors.map(({ id }) => id),
        targetCity: next.id,
        rally: previousTile,
        stage: 'march',
        lastProgressTurn: turn,
        startPower: power(survivors),
      };
      memory.numbers['operation.tile'] = next.tile;
    } else {
      current.units = survivors.map(({ id }) => id);
      if (!openWar && op.stage === 'march') current.stage = 'gather';
      if (current.stage !== 'gather') {
        if (!openWar && op.stage === 'siege') return end();
        const city = original && visible(original.tile) ? state.cities[original.id] : undefined;
        const progress = state.log.entries.reduce((latest, event) => {
          if (event.turn <= latest || !event.seenBy.includes(civ)) return latest;
          if (event.type === 'UnitRemoved' && event.owner === target && event.by === civ)
            return event.turn;
          if (
            event.type === 'CombatResolved' &&
            event.defender.kind === 'city' &&
            event.defender.id === op.targetCity &&
            (event.defender.damage > 0 || event.wallsDamage > 0)
          )
            return event.turn;
          return latest;
        }, op.lastProgressTurn);
        current.lastProgressTurn = Math.max(progress, city?.lastDamagedTurn ?? 0);
        if (
          power(survivors) * 100 < op.startPower * t.OP_ABORT_POWER_PCT! ||
          turn >= current.lastProgressTurn + t.OP_STALL_TURNS!
        )
          return end();
      }
    }
  }
  memory.operation = current;
  if (current.kind === 'landing') return [];
  if (current.stage !== 'gather') return [];
  const targetTile = memory.numbers['operation.tile']!;
  const ancient = era === 0;
  const encampment = Object.values(state.districts.byTile).some(
    ({ city, type, tile, complete }) =>
      city === current.targetCity && type === 'dist.encampment' && visible(tile) && complete,
  );
  if (memory.numbers['operation.era'] !== era) {
    memory.numbers['operation.era'] = era;
    memory.numbers['slot.siege'] = 0;
    memory.numbers['slot.line'] = 0;
    delete memory.timers.slotRaise;
  }
  const siegeCount = ancient ? 0 : era >= modernEraIndex || encampment ? 3 : 2;
  const minimum = [3, ancient ? 2 : 1, siegeCount + (memory.numbers['slot.siege'] ?? 0), 1];
  const desired = [t.LINE_SLOT_MAX!, 2, minimum[2]!, 1];
  const assigned: Unit[] = [];
  const inRally = (unit: Unit) => distance(unit.tile, current.rally) <= t.RALLY_RADIUS!;
  const rank = (a: Unit, b: Unit) =>
    distance(a.tile, current.rally) - distance(b.tile, current.rally) || a.id - b.id;
  const slots = desired.map((count, i) => {
    const selected = field
      .filter((unit) => group(unit.type) === i)
      .sort(rank)
      .slice(0, count);
    assigned.push(...selected);
    return selected.filter(inRally).length + (train[i]!.length ? 0 : count - selected.length);
  });
  if (current.kind === 'supportAlly')
    assigned.push(
      ...field
        .filter((unit) => !assigned.includes(unit))
        .sort(rank)
        .slice(
          0,
          Math.max(0, Math.ceil((field.length * t.SUPPORT_COMMIT_PCT!) / 100) - assigned.length),
        ),
    );
  current.units = assigned.map(({ id }) => id).sort((a, b) => a - b);
  const elapsed = turn - current.started;
  if (elapsed >= t.GATHER_MAX_TURNS! + t.GATHER_EXTRA_TURNS!) return end();
  const gathered =
    slots.every((count, i) => count >= minimum[i]!) ||
    (elapsed >= t.GATHER_MAX_TURNS! &&
      slots.reduce((sum, n) => sum + n, 0) * 100 >=
        desired.reduce((sum, n) => sum + n, 0) * t.GATHER_MIN_PCT!);
  const present = assigned.filter(inRally);
  const supportReady =
    current.kind !== 'supportAlly' || present.length * 100 >= field.length * t.SUPPORT_COMMIT_PCT!;
  if (gathered && supportReady && present.length && current.targetCity !== null) {
    onGathered?.();
    const canArrive = present.every(
      (unit) => targetRoute(unit.type, current.rally, targetTile) !== null,
    );
    const bypass =
      memory.defensiveWars.includes(target) ||
      (op?.kind === 'siege' && war(target)?.jointPartners[civ] != null);
    const prediction = bypass || !canArrive ? null : forecast(current.targetCity, present);
    if (canArrive && (bypass || passes(prediction))) {
      current.stage = 'march';
      current.units = present.map(({ id }) => id).sort((a, b) => a - b);
      current.startPower = power(present);
      current.lastProgressTurn = turn;
      if (openWar) {
        memory.posture = 'attack';
        memory.postureSince = turn;
      }
      return [];
    }
    if (
      prediction &&
      turn >= (memory.timers.slotRaise ?? 0) &&
      prediction.wallHp > 0 &&
      train[2]!.length &&
      desired[2]! < t.SIEGE_SLOT_MAX!
    ) {
      memory.numbers['slot.siege'] = (memory.numbers['slot.siege'] ?? 0) + 1;
      memory.timers.slotRaise = turn + t.SLOT_RAISE_INTERVAL!;
      desired[2]!++;
    }
  }
  return train.flatMap((queues, i) => {
    const available = field.filter(({ type }) => group(type) === i).length;
    const queued = homes
      .flatMap(({ queue }) => queue)
      .filter((item) => item.kind === 'unit' && group(item.id) === i).length;
    return queues
      .filter(({ city }) => !state.cities[city]!.queue.length)
      .filter((queue, index, all) => all.findIndex(({ city }) => city === queue.city) === index)
      .slice(0, Math.max(0, desired[i]! - available - queued));
  });
}

export function moveLandOperation(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  memory: Memory,
  attempt: Attempt,
) {
  const op = memory.operation;
  const target = memory.numbers['operation.tile'];
  const { distance } = geography(state);
  const paths = (id: number) => reachablePaths(state, ctx, id, (tile) => isVisible(ctx, civ, tile));
  for (const [key, id] of Object.entries(memory.numbers)) {
    if (!key.startsWith('garrison.')) continue;
    const city = state.cities[Number(key.slice('garrison.'.length))];
    const unit = state.units[id];
    if (city?.owner !== civ || unit?.owner !== civ || unit.tile === city.tile) {
      delete memory.numbers[key];
      continue;
    }
    const route = referenceUnitRoute(state, ctx, civ, unit.type, unit.tile, [city.tile], {
      maxTurns: ctx.rules.constants.AIOPERATIONS!.MARCH_MAX_TURNS!,
      landOnly: true,
    });
    const reachable = paths(id);
    const next = route?.path.findLast(({ tile, turn }) => turn === 1 && reachable.has(tile));
    if (next) attempt({ type: 'MoveUnit', civ, unit: id, path: reachable.get(next.tile)!.path });
  }
  if (
    !op ||
    op.kind === 'landing' ||
    target === undefined ||
    memory.posture === 'defend' ||
    (op.stage !== 'gather' && op.stage !== 'march')
  )
    return;
  if (
    op.stage === 'march' &&
    !warRecord(state, civ, op.target) &&
    state.civs[op.target]?.kind !== 'freeCities'
  )
    return;
  const t = ctx.rules.constants.AIOPERATIONS!;
  const objective = op.stage === 'gather' ? op.rally : target;
  const units = op.units.flatMap((id) =>
    state.units[id]?.owner === civ ? [state.units[id]!] : [],
  );
  if (!units.length) return;
  if (
    op.stage === 'march' &&
    state.log.entries.some(
      (event) =>
        event.type === 'CombatResolved' &&
        event.turn >= op.lastProgressTurn &&
        event.seenBy.includes(civ) &&
        event.defender.kind === 'unit' &&
        event.defender.civ === civ &&
        op.units.includes(event.defender.id),
    )
  ) {
    op.stage = 'siege';
    return;
  }
  const march = op.stage === 'march';
  const ring = march
    ? state.map.tiles.flatMap((_, tile) => {
        const at = distance(tile, objective);
        return (at === 2 || at === 3) && distance(tile, op.rally) < distance(objective, op.rally)
          ? [tile]
          : [];
      })
    : [];
  const remaining = (unit: Unit, tile: number) =>
    !march
      ? distance(tile, objective)
      : (referenceUnitRoute(state, ctx, civ, unit.type, tile, ring, {
          maxTurns: t.MARCH_MAX_TURNS!,
          landOnly: true,
        })?.path.length ?? Infinity);
  const ranked = units
    .map((unit) => ({ unit, left: remaining(unit, unit.tile) }))
    .filter(({ left }) => Number.isFinite(left))
    .sort((a, b) => a.left - b.left || a.unit.id - b.unit.id);
  const minimum = march ? Math.max(0, (ranked.at(-1)?.left ?? 0) - t.COHESION_GAP!) : 0;
  for (const { unit, left } of ranked) {
    if (left <= (march ? 0 : t.RALLY_RADIUS!)) continue;
    const choices = [...paths(unit.id).entries()]
      .map(([tile, path]) => ({ tile, path, left: remaining(unit, tile) }))
      .filter((choice) => choice.left < left && choice.left >= minimum)
      .sort((a, b) => a.left - b.left || a.tile - b.tile);
    const path = choices[0]?.path.path;
    if (path?.length) attempt({ type: 'MoveUnit', civ, unit: unit.id, path });
  }
  if (
    op.stage === 'march' &&
    units.filter(({ id }) => distance(state.units[id]?.tile ?? op.rally, target) <= 3).length *
      100 >=
      units.length * t.SIEGE_STAGE_PCT!
  )
    op.stage = 'siege';
}

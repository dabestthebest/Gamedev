import {
  applyCommand,
  createContext,
  isVisible,
  referenceUnitRoute,
  siegeCityStrength,
  validateCommand,
  warRecord,
} from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import { distinctDestinations, waterDistances } from './landingRoutes.ts';
import { simulateSiege } from './siege.ts';
import { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Context = Parameters<typeof aiView>[2];
type Memory = GameState['ai'][number];
type Unit = GameState['units'][number];
type Queue = Extract<Command, { type: 'SetQueue' }>;
type Train = Extract<Queue['items'][number], { kind: 'unit' }>['id'];
type Move = Extract<Command, { type: 'MoveUnit' }>;
type Landing = NonNullable<ReturnType<View['landing']>>;

const line = ['uclass.melee', 'uclass.anti_cavalry'];

function embarkEndpoints(view: View, unit: Unit, route: Landing, radius: number) {
  return [...view.automation.reachable(unit.id).keys()].filter(
    (tile) => route.depths.has(tile) && view.automation.distance(tile, route.port) <= radius + 1,
  );
}

export function planLanding(
  state: GameState,
  ctx: Context,
  civ: number,
  memory: Memory,
  view: View,
  onGathered?: () => void,
  observeSiege?: (result: ReturnType<typeof simulateSiege>) => void,
): Queue[] {
  const { operation: op, numbers } = memory;
  if (op?.kind !== 'landing' || memory.posture === 'defend') return [];
  const targetTile = numbers['operation.tile']!;
  const t = ctx.rules.constants.AIOPERATIONS!;
  const a = view.automation;
  const cls = (type: string) => String(ctx.rules.records[type]?.class);
  const ship = (unit: Unit) => ctx.rules.records[unit.type]?.domain === 'naval';
  const units = a.ownUnits().filter(({ hp }) => hp > 0);
  const assigned = units.filter(({ id }) => op.units.includes(id));
  const ended = () => {
    for (const { id, embarked } of assigned) {
      if (!embarked) continue;
      numbers['landing.return'] = op.rally;
      numbers[`landing.return.${id}`] = op.rally;
    }
    delete numbers['landing.embarkedTurn'];
    memory.operation = null;
    memory.posture = 'peace';
    memory.postureSince = view.turn;
    memory.warTarget = null;
    memory.plannedWar = null;
    return [];
  };
  const landing = view.landing(targetTile);
  const war = !!warRecord(state, civ, op.target);
  const currentDefense =
    op.targetCity === null ? null : siegeCityStrength(state, ctx, civ, op.targetCity);
  if (currentDefense && state.cities[op.targetCity!]!.owner !== op.target) {
    if (state.cities[op.targetCity!]!.owner === civ) {
      const city = state.cities[op.targetCity!]!;
      const guard = assigned
        .filter((unit) => line.includes(cls(unit.type)))
        .sort(
          (a, b) =>
            view.automation.distance(a.tile, city.tile) -
              view.automation.distance(b.tile, city.tile) || a.id - b.id,
        )[0];
      if (guard) numbers[`garrison.${city.id}`] = guard.id;
    }
    return ended();
  }
  if (op.stage === 'siege') {
    const last =
      op.targetCity === null || !currentDefense
        ? 0
        : (state.cities[op.targetCity]?.lastDamagedTurn ?? 0);
    op.lastProgressTurn = Math.max(op.lastProgressTurn, last);
    return !war || view.turn >= op.lastProgressTurn + t.OP_STALL_TURNS! ? ended() : [];
  }
  if ((op.stage === 'embark' && !war) || op.stage === 'gather') {
    delete numbers['landing.embarkedTurn'];
    if (!landing || view.turn >= op.started + t.GATHER_MAX_TURNS! + t.GATHER_EXTRA_TURNS!)
      return ended();
    op.stage = 'gather';
    op.rally = landing.port;
    const free = units
      .filter(
        (unit) =>
          !unit.embarked &&
          !view.management.isGarrison(unit) &&
          !view.cities.some(({ id }) => numbers[`garrison.${id}`] === unit.id),
      )
      .sort(
        (a, b) =>
          view.automation.distance(a.tile, op.rally) - view.automation.distance(b.tile, op.rally) ||
          a.id - b.id,
      );
    const cavalry = ['uclass.heavy_cavalry', 'uclass.light_cavalry'];
    const landMilitary = (type: string) =>
      [...line, 'uclass.siege', 'uclass.ranged', ...cavalry].includes(cls(type));
    const squad: Unit[] = [];
    const queues: Queue[] = [];
    for (const [accept, count] of [
      [(type: string) => line.includes(cls(type)), 2],
      [(type: string) => cls(type) === 'uclass.siege', 1],
      [landMilitary, 4],
      [(type: string) => cls(type) === 'uclass.naval_ranged', 1],
      [
        (type: string) => ['uclass.naval_melee', 'uclass.naval_ranged'].includes(cls(type)),
        t.LANDING_MIN_ESCORTS!,
      ],
    ] as const) {
      const total = squad.filter(({ type }) => accept(type)).length;
      const next = free
        .filter((unit) => accept(unit.type) && !squad.includes(unit))
        .slice(0, Math.max(0, count - total));
      squad.push(...next);
      if (total + next.length >= count) continue;
      const types = (ctx.rules.order.unit ?? []) as Train[];
      const ranked = types
        .filter(accept)
        .sort(
          (a, b) =>
            Number(
              ctx.rules.records[b]?.bombard ?? ctx.rules.records[b]?.rs ?? ctx.rules.records[b]?.cs,
            ) -
            Number(
              ctx.rules.records[a]?.bombard ?? ctx.rules.records[a]?.rs ?? ctx.rules.records[a]?.cs,
            ),
        );
      const queued = view.cities
        .flatMap(({ queue }) => queue)
        .filter((item) => item.kind === 'unit' && accept(item.id)).length;
      let missing = count - total - next.length - queued;
      for (const city of view.cities) {
        if (missing <= 0) break;
        if (city.queue.length || queues.some((q) => q.city === city.id)) continue;
        const order = ranked
          .map((id): Queue => ({
            type: 'SetQueue',
            civ,
            city: city.id,
            items: [{ kind: 'unit', id }],
            repeat: false,
          }))
          .find((cmd) => validateCommand(state, cmd, ctx).ok);
        if (order) {
          queues.push(order);
          missing--;
        }
      }
    }
    op.units = squad.map(({ id }) => id);
    const land = squad.filter((unit) => !ship(unit));
    const present =
      squad.every((unit) => a.distance(unit.tile, op.rally) <= t.RALLY_RADIUS!) &&
      distinctDestinations(
        new Map(
          land.map((unit) => [unit.id, embarkEndpoints(view, unit, landing, t.RALLY_RADIUS!)]),
        ),
      ).size === land.length;
    const gathered =
      present &&
      land.length >= 4 &&
      land.filter(({ type }) => line.includes(cls(type))).length >= 2 &&
      land.some(({ type }) => cls(type) === 'uclass.siege') &&
      squad.filter(ship).length >= t.LANDING_MIN_ESCORTS!;
    if (gathered) onGathered?.();
    if (gathered && currentDefense && Math.ceil(landing.length / 2) + 2 <= t.MARCH_MAX_TURNS!) {
      if (warRecord(state, civ, op.target)?.jointPartners[civ] != null) {
        op.stage = 'embark';
        return queues;
      }
      const city = state.cities[op.targetCity!]!;
      const result = simulateSiege(
        ctx.rules,
        {
          ...currentDefense,
          hp: city.hp,
          wallHp: city.wallHp,
          waterNeighbours: a.neighbours(targetTile).filter((tile) => a.passable(tile, true)).length,
        },
        squad,
        Object.values(state.units).filter(
          (unit) =>
            unit.owner === op.target &&
            isVisible(ctx, civ, unit.tile) &&
            a.distance(unit.tile, targetTile) <= 2,
        ),
      );
      observeSiege?.(result);
      if (result.captureTurn !== null && result.losses <= t.SIEGE_MAX_LOSSES!) op.stage = 'embark';
    }
    return queues;
  }
  if (!war || !landing) return ended();
  if (op.stage === 'embark' && numbers['landing.embarkedTurn'] === undefined) {
    numbers['landing.escorts'] = assigned.filter(ship).length;
    numbers['landing.land'] = assigned.filter((u) => !ship(u)).length;
    op.lastProgressTurn = view.turn;
    numbers['landing.embarkedTurn'] = view.turn;
  } else if (
    assigned.filter(ship).length * 100 <
      numbers['landing.escorts']! * (100 - t.LANDING_ESCORT_LOSS_PCT!) ||
    assigned.filter((u) => !ship(u)).length < numbers['landing.land']! - 1 ||
    view.turn >= op.lastProgressTurn + t.OP_STALL_TURNS!
  )
    return ended();
  return [];
}

export function moveLanding(
  state: GameState,
  ctx: Context,
  civ: number,
  memory: Memory,
  attempt: (command: Command) => boolean,
) {
  const op = memory.operation;
  const view = aiView(state, civ, ctx, memory);
  const returning = memory.numbers['landing.return'];
  const t = ctx.rules.constants.AIOPERATIONS!;
  const moveToward = (unit: Unit, goals: readonly number[], landOnly = false) => {
    const route = referenceUnitRoute(state, ctx, civ, unit.type, unit.tile, goals, {
      maxTurns: t.MARCH_MAX_TURNS!,
      landOnly,
      unitId: unit.id,
    });
    const current = aiView(state, civ, ctx, memory);
    const paths = current.automation.reachable(unit.id);
    const next = route?.path.findLast(
      ({ tile }) => paths.has(tile) && current.naval.safeWaterEnd(unit, tile),
    );
    if (next) attempt({ type: 'MoveUnit', civ, unit: unit.id, path: paths.get(next.tile)!.path });
  };
  if (returning !== undefined) {
    const embarked = view.automation
      .ownUnits()
      .filter((unit) => unit.embarked && memory.numbers[`landing.return.${unit.id}`] !== undefined);
    for (const unit of embarked)
      moveToward(unit, [
        memory.numbers[`landing.return.${unit.id}`]!,
        ...view.automation
          .neighbours(memory.numbers[`landing.return.${unit.id}`]!)
          .filter((tile) => view.automation.passable(tile)),
      ]);
    const stillReturning = new Set(
      embarked.filter((unit) => unit.embarked).map(({ id }) => `landing.return.${id}`),
    );
    for (const key of Object.keys(memory.numbers))
      if (key.startsWith('landing.return.') && !stillReturning.has(key)) delete memory.numbers[key];
    if (!stillReturning.size) delete memory.numbers['landing.return'];
  }
  if (!op || op.kind !== 'landing' || op.stage === 'siege' || memory.posture === 'defend') return;
  const tile = memory.numbers['operation.tile']!;
  const route = view.landing(tile);
  if (!route) return;
  const ship = (unit: Unit) => ctx.rules.records[unit.type]?.domain === 'naval';
  const assigned = () =>
    view.automation
      .ownUnits()
      .filter(({ id }) => op.units.includes(id))
      .sort((a, b) => Number(ship(b)) - Number(ship(a)) || a.id - b.id);
  if (op.stage === 'gather') {
    const coast = view.automation
      .knownTiles()
      .filter(
        (tile) =>
          view.automation.distance(tile, op.rally) <= t.RALLY_RADIUS! &&
          view.automation.passable(tile) &&
          view.automation.neighbours(tile).some((at) => route.depths.has(at)),
      );
    const group = assigned();
    const ready = distinctDestinations(
      new Map(
        group
          .filter((unit) => !ship(unit))
          .map((unit) => [unit.id, embarkEndpoints(view, unit, route, t.RALLY_RADIUS!)]),
      ),
    );
    for (const unit of group) {
      const nearby = view.automation.distance(unit.tile, op.rally) <= t.RALLY_RADIUS!;
      if (nearby && (ship(unit) || ready.has(unit.id))) continue;
      moveToward(
        unit,
        ship(unit)
          ? [
              op.rally,
              ...view.automation
                .neighbours(op.rally)
                .filter((tile) => view.automation.passable(tile, true)),
            ]
          : coast.filter((tile) => tile !== unit.tile),
        !ship(unit),
      );
    }
    return;
  }
  if (!warRecord(state, civ, op.target)) return;
  const fleet = assigned();
  const land = fleet.filter((unit) => !ship(unit));
  const liveMoves = (world: GameState, frame: Context, unit: Unit) => {
    const v = aiView(world, civ, frame, memory);
    return [...v.automation.reachable(unit.id)].flatMap(([tile, { path }]) => {
      if (!path.length) return [];
      if (!v.naval.safeWaterEnd(unit, tile)) return [];
      return [{ tile, path }];
    });
  };
  function coordinated(
    group: Unit[],
    choices: (world: GameState, frame: Context, unit: Unit) => { tile: number; path: number[] }[],
  ) {
    const scratch = JSON.parse(JSON.stringify(state)) as GameState;
    const frame = createContext(ctx.rules);
    frame.cache.visible.set(civ, new Set(ctx.cache.visible.get(civ)));
    const destinations = distinctDestinations(
      new Map(
        group.map((unit) => [unit.id, choices(scratch, frame, unit).map(({ tile }) => tile)]),
      ),
    );
    if (destinations.size !== group.length) return false;
    const moves: Move[] = [];
    for (const unit of group) {
      const candidate = choices(scratch, frame, scratch.units[unit.id]!).find(
        ({ tile }) => tile === destinations.get(unit.id),
      );
      if (!candidate) return false;
      const command: Move = { type: 'MoveUnit', civ, unit: unit.id, path: candidate.path };
      if (
        !applyCommand(scratch, command, frame).ok ||
        scratch.units[unit.id]?.tile !== candidate.tile
      )
        return false;
      moves.push(command);
    }
    return moves.every(attempt);
  }
  const depth = (tile: number) => route.depths.get(tile) ?? Infinity;
  if (op.stage === 'embark') {
    const fromPort = (at: number) => view.automation.distance(at, op.rally) <= t.RALLY_RADIUS! + 1;
    for (const unit of fleet.filter((unit) => ship(unit) && unit.hp >= t.SHIP_RETREAT_HP!)) {
      const first = liveMoves(state, ctx, unit)
        .filter(({ tile }) => fromPort(tile) && depth(tile) < depth(unit.tile))
        .sort((a, b) => depth(a.tile) - depth(b.tile) || a.tile - b.tile)[0];
      if (first) attempt({ type: 'MoveUnit', civ, unit: unit.id, path: first.path });
    }
    if (
      coordinated(land, (world, frame, unit) =>
        liveMoves(world, frame, unit)
          .filter(({ tile }) => fromPort(tile) && Number.isFinite(depth(tile)))
          .sort((a, b) => depth(a.tile) - depth(b.tile) || a.tile - b.tile),
      )
    ) {
      op.stage = 'sail';
      memory.numbers['landing.embarkedTurn'] = view.turn;
      memory.numbers['landing.escorts'] = fleet.filter(ship).length;
      memory.numbers['landing.land'] = land.length;
      op.lastProgressTurn = view.turn;
    }
    return;
  }
  if (land.every((unit) => unit.embarked && depth(unit.tile) <= t.LANDING_STAGING_DIST!))
    op.stage = 'land';
  if (
    op.stage === 'land' &&
    coordinated(land, (world, frame, unit) =>
      liveMoves(world, frame, unit)
        .filter(({ tile }) => route.beaches.has(tile))
        .sort(
          (a, b) =>
            view.automation.distance(a.tile, tile) - view.automation.distance(b.tile, tile) ||
            a.tile - b.tile,
        ),
    )
  ) {
    op.stage = 'siege';
    op.lastProgressTurn = view.turn;
    return;
  }
  const { neighbours } = view.automation;
  const staging = distinctDestinations(
    new Map(
      [...route.beaches]
        .sort((a, b) => a - b)
        .map((beach) => [
          beach,
          neighbours(beach)
            .filter((at) => depth(at) === 1)
            .toSorted((a, b) => a - b),
        ]),
    ),
  );
  const lanes = [...staging.values()].map((at) => waterDistances(at, route.depths, neighbours));
  const available = new Set(lanes.keys());
  const formation = land.map((unit) => {
    const index = [...available].sort(
      (a, b) =>
        (lanes[a]!.get(unit.tile) ?? Infinity) - (lanes[b]!.get(unit.tile) ?? Infinity) || a - b,
    )[0];
    if (index === undefined) return undefined;
    available.delete(index);
    return lanes[index];
  });
  const oldTiles = fleet.map(({ tile }) => tile);
  for (const unit of fleet) {
    if (ship(unit) && unit.hp < t.SHIP_RETREAT_HP!) continue;
    const lane = formation[land.indexOf(unit)];
    const remaining = (at: number) =>
      op.stage === 'sail' ? depth(at) : (lane?.get(at) ?? depth(at));
    const next = liveMoves(state, ctx, unit)
      .filter(
        ({ tile, path }) =>
          path.every((at) => route.depths.has(at)) &&
          (ship(unit) || op.stage !== 'sail' || depth(tile) >= t.LANDING_STAGING_DIST!) &&
          remaining(tile) < remaining(unit.tile),
      )
      .sort(
        (a, b) =>
          remaining(a.tile) - remaining(b.tile) ||
          (lane?.get(a.tile) ?? 0) - (lane?.get(b.tile) ?? 0) ||
          a.tile - b.tile,
      )[0];
    if (next) attempt({ type: 'MoveUnit', civ, unit: unit.id, path: next.path });
  }
  if (fleet.some(({ tile }, index) => tile !== oldTiles[index])) op.lastProgressTurn = view.turn;
}

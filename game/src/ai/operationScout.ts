import {
  isVisible,
  isWater,
  reachablePaths,
  referenceUnitRoute,
  seenTile,
  unitSlot,
} from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type Context = Parameters<typeof aiView>[2];
type View = ReturnType<typeof aiView>;
type Memory = GameState['ai'][number];

export function scoutOperation(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  memory: Memory,
  view: View,
): Command | undefined {
  const previous = memory.numbers['operation.scout'];
  const previousViewpoint = memory.numbers['operation.scoutViewpoint'];
  const previousTarget = memory.numbers['operation.scoutTarget'];
  delete memory.numbers['operation.scout'];
  delete memory.numbers['operation.scoutViewpoint'];
  delete memory.numbers['operation.scoutTarget'];
  const op = memory.operation;
  const tile = memory.numbers['operation.tile'];
  if (
    memory.posture === 'defend' ||
    !op ||
    !['gather', 'march'].includes(op.stage) ||
    op.kind === 'landing' ||
    tile === undefined ||
    op.targetCity === null
  )
    return;
  const visible = (at: number) => isVisible(ctx, civ, at);
  const { distance, ownUnits, canObserveFrom, passable } = view.automation;
  const reserved = new Set(view.cities.map(({ id }) => memory.numbers[`garrison.${id}`]));
  const units = ownUnits().filter(
    (unit) =>
      !unit.embarked &&
      unitSlot(ctx.rules, unit.type) === 'military' &&
      !op.units.includes(unit.id) &&
      !reserved.has(unit.id) &&
      !view.management.isGarrison(unit),
  );
  if (visible(tile)) {
    if (units.some(({ id }) => id === previous)) memory.numbers['operation.scout'] = previous!;
    return;
  }
  if (op.stage !== 'gather') return;
  const seen = seenTile(state, civ, tile);
  if (seen?.city !== op.targetCity || seen.cityPopulation === null) return;
  const maxTurns = ctx.rules.constants.AIOPERATIONS!.MARCH_MAX_TURNS!;
  const sight = (type: string) => Number(ctx.rules.records[type]?.sight ?? 1);
  const viewpoints = new Map<number, number[]>();
  const goalsFor = (radius: number) => {
    const cached = viewpoints.get(radius);
    if (cached) return cached;
    const goals = state.map.tiles.flatMap((_, at) =>
      at !== tile &&
      distance(at, tile) <= radius + 1 &&
      passable(at) &&
      canObserveFrom(at, tile, radius)
        ? [at]
        : [],
    );
    viewpoints.set(radius, goals);
    return goals;
  };
  const routeFor = (unit: (typeof units)[number], goals: readonly number[]) => {
    const route = referenceUnitRoute(state, ctx, civ, unit.type, unit.tile, goals, {
      maxTurns,
      landOnly: true,
      unitId: unit.id,
    });
    const viewpoint = route?.path.at(-1)?.tile;
    return route && viewpoint !== undefined ? { unit, route, viewpoint } : undefined;
  };
  const observer = units.find(({ id }) => id === previous);
  const retained =
    observer &&
    previousTarget === op.targetCity &&
    previousViewpoint !== undefined &&
    goalsFor(sight(observer.type)).includes(previousViewpoint)
      ? routeFor(observer, [previousViewpoint])
      : undefined;
  const chosen =
    retained ??
    units
      .flatMap((unit) => {
        const candidate = routeFor(unit, goalsFor(sight(unit.type)));
        return candidate ? [candidate] : [];
      })
      .sort(
        (a, b) =>
          a.route.turns - b.route.turns ||
          a.route.path.length - b.route.path.length ||
          a.unit.id - b.unit.id,
      )[0];
  if (!chosen) return;
  memory.numbers['operation.scout'] = chosen.unit.id;
  memory.numbers['operation.scoutViewpoint'] = chosen.viewpoint;
  memory.numbers['operation.scoutTarget'] = op.targetCity;
  const paths = reachablePaths(
    state,
    ctx,
    chosen.unit.id,
    (at) => visible(at) && !isWater(state, at),
  );
  const next = chosen.route.path.findLast(({ turn, tile }) => turn === 1 && paths.has(tile));
  if (next)
    return { type: 'MoveUnit', civ, unit: chosen.unit.id, path: paths.get(next.tile)!.path };
}

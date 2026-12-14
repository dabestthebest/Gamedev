import { isVisible, reachablePaths, referenceUnitRoute, seenTile, unitSlot } from '#rules/api.ts';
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
  const previousFrom = memory.numbers['operation.scoutFrom'];
  delete memory.numbers['operation.scout'];
  delete memory.numbers['operation.scoutFrom'];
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
  const radius = Math.max(0, ...units.map(({ type }) => sight(type)));
  const nearby = state.map.tiles.flatMap((_, at) => {
    const gap = distance(at, tile);
    return gap > 0 && gap <= radius ? [{ at, gap }] : [];
  });
  const recon = (type: string) => ctx.rules.records[type]?.class === 'uclass.recon';
  const ranked = units
    .flatMap((unit) => {
      const gap = distance(unit.tile, tile);
      const paths = reachablePaths(state, ctx, unit.id, visible);
      if (unit.id === previous && previousFrom !== undefined) paths.delete(previousFrom);
      const observation = [...paths]
        .filter(
          ([at]) =>
            distance(at, tile) <= sight(unit.type) + 1 &&
            passable(at) &&
            canObserveFrom(at, tile, sight(unit.type)),
        )
        .sort(
          ([a, left], [b, right]) =>
            left.path.length - right.path.length || distance(a, tile) - distance(b, tile) || a - b,
        )[0];
      if (observation) return [{ unit, reveals: true, turns: 1, path: observation[1].path }];
      const goals = nearby.filter((next) => next.gap < gap && next.gap <= sight(unit.type));
      const route = referenceUnitRoute(
        state,
        ctx,
        civ,
        unit.type,
        unit.tile,
        goals.map(({ at }) => at),
        { maxTurns, landOnly: true },
      );
      const next = route?.path.findLast(({ tile }) => paths.has(tile));
      const sideways = next
        ? undefined
        : nearby.find(
            ({ at, gap: nextGap }) =>
              nextGap === gap && gap <= sight(unit.type) && paths.has(at) && passable(at),
          );
      const end = next?.tile ?? sideways?.at;
      return route || sideways
        ? [
            {
              unit,
              reveals: false,
              turns: sideways ? 1 : route!.turns,
              path: end === undefined ? undefined : paths.get(end)!.path,
            },
          ]
        : [];
    })
    .sort(
      (a, b) =>
        Number(b.reveals) - Number(a.reveals) ||
        Number(b.unit.id === previous) - Number(a.unit.id === previous) ||
        Number(recon(b.unit.type)) - Number(recon(a.unit.type)) ||
        a.turns - b.turns ||
        a.unit.id - b.unit.id,
    );
  const chosen = ranked.find(({ path }) => path?.length) ?? ranked[0];
  if (!chosen) return;
  memory.numbers['operation.scout'] = chosen.unit.id;
  if (chosen.path?.length) {
    memory.numbers['operation.scoutFrom'] = chosen.unit.tile;
    return { type: 'MoveUnit', civ, unit: chosen.unit.id, path: chosen.path };
  }
  if (chosen.unit.id === previous && previousFrom !== undefined)
    memory.numbers['operation.scoutFrom'] = previousFrom;
}

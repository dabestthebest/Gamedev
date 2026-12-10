import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Unit = GameState['units'][number];
type Move = Extract<Command, { type: 'MoveUnit' }>;
type ImprovementId = Extract<Command, { type: 'BuildImprovement' }>['improvement'];
type Attempt = (command: Command | undefined) => boolean;

export function routesFrom(view: View, from: number, allowed: (tile: number) => boolean) {
  const paths = new Map<number, { distance: number; first: number }>([
    [from, { distance: 0, first: from }],
  ]);
  for (const [at, path] of paths)
    for (const tile of view.automation.neighbours(at))
      if (!paths.has(tile) && allowed(tile))
        paths.set(tile, { distance: path.distance + 1, first: at === from ? tile : path.first });
  return paths;
}

const move = (unit: Unit, path: number[]): Move => ({
  type: 'MoveUnit',
  civ: unit.owner,
  unit: unit.id,
  path,
});

const sleep = (unit: Unit): Command => ({
  type: 'SetUnitOrder',
  civ: unit.owner,
  unit: unit.id,
  order: 'sleep',
});

export function scoutJob(view: View, unit: Unit, human: boolean): Command | undefined {
  if (unit.moves <= 0 || unit.movementLocked) return;
  const a = view.automation;
  const weights = a.rules.constants.AI!;
  const naval = a.rules.records[unit.type]?.domain === 'naval' || unit.embarked;
  const ends = a.reachable(unit.id);
  const safePath = (tile: number) => {
    const owner = a.known(tile)?.owner;
    return (
      a.passable(tile, naval) &&
      (owner == null || owner === unit.owner) &&
      (a.visibleTile(tile) === undefined || view.dangerTo(unit, tile) === 0)
    );
  };
  const targets = [...routesFrom(view, unit.tile, safePath)].flatMap(([tile, { distance }]) =>
    distance === 0 ? [] : [{ tile, distance }],
  );
  const toward = (target: number) => {
    const paths = routesFrom(view, target, safePath);
    const candidate = [...ends]
      .filter(
        ([tile]) =>
          (paths.get(tile)?.distance ?? Infinity) < (paths.get(unit.tile)?.distance ?? Infinity),
      )
      .sort(([a], [b]) => paths.get(a)!.distance - paths.get(b)!.distance || a - b)[0];
    return candidate ? move(unit, candidate[1].path) : undefined;
  };
  const villages = targets.filter(
    ({ tile }) => a.village(tile) && a.distance(tile, unit.tile) <= weights.SCOUT_VILLAGE_RADIUS!,
  );
  for (const { tile } of villages.sort((a, b) => a.distance - b.distance || a.tile - b.tile)) {
    const preferred = toward(tile);
    if (preferred) return preferred;
  }
  const best = [...ends]
    .map(([tile, { path }]) => {
      const { reveals, hills } = view.scoutScore(tile);
      return {
        tile,
        path,
        score:
          weights.SCOUT_REVEAL_W! * reveals +
          weights.SCOUT_HILLS_BONUS! * hills -
          weights.SCOUT_DANGER_W! * Number(view.dangerTo(unit, tile) > 0),
        reveals,
      };
    })
    .filter(({ reveals }) => reveals > 0)
    .sort((a, b) => b.score - a.score || a.tile - b.tile)[0];
  if (best) return move(unit, best.path);
  for (const { tile } of targets.sort((a, b) => a.distance - b.distance || a.tile - b.tile)) {
    if (view.scoutScore(tile).reveals === 0) continue;
    const preferred = toward(tile);
    if (preferred) return preferred;
  }
  if (human) return sleep(unit);
  const home = [...view.cities].sort(
    (x, y) => a.distance(unit.tile, x.tile) - a.distance(unit.tile, y.tile) || x.id - y.id,
  )[0];
  if (home?.tile === unit.tile && a.landMilitary().length > a.militaryTarget())
    return { type: 'DisbandUnit', civ: unit.owner, unit: unit.id };
  return home && toward(home.tile);
}

export function roadJobs(view: View, civ: number) {
  const a = view.automation;
  const jobs = new Set<number>();
  const centers = new Set(view.cities.map(({ tile }) => tile));
  const passable = (tile: number) => {
    const known = a.known(tile);
    return !!known && (known.owner === null || known.owner === civ) && a.passable(tile);
  };
  const road = (tile: number) => !!a.known(tile)?.road || centers.has(tile);
  const gap = (tile: number) => passable(tile) && a.canPlaceRoad(tile);
  for (const origin of view.cities) {
    const connected = routesFrom(view, origin.tile, (tile) => passable(tile) && road(tile));
    const cities = view.cities.filter(
      ({ id, tile }) =>
        id > origin.id &&
        a.distance(origin.tile, tile) <= a.rules.constants.AI!.BUILDER_ROAD_RADIUS! &&
        !connected.has(tile),
    );
    if (!cities.length) continue;
    for (const { tile } of cities) {
      const path = routesFrom(view, tile, (at) => passable(at) && (road(at) || gap(at)));
      for (let at = origin.tile; at !== tile;) {
        const next = a
          .neighbours(at)
          .filter((t) => path.get(t)?.distance === (path.get(at)?.distance ?? 0) - 1)[0];
        if (next === undefined) break;
        if (!road(next)) {
          jobs.add(next);
          break;
        }
        at = next;
      }
    }
  }
  return jobs;
}

export function builderJob(
  getView: () => View,
  unit: Unit,
  human: boolean,
  reserved: Set<number>,
  roads: ReadonlySet<number>,
  attempt: Attempt,
) {
  if (unit.moves <= 0 || unit.movementLocked) return;
  const view = getView();
  const a = view.automation;
  const ai = a.rules.constants.AI!;
  const yieldValue = (yields: unknown) => {
    const y = (yields ?? {}) as Record<string, number>;
    return (
      Object.entries(y).reduce(
        (sum, [kind, n]) => sum + n * 2 * ai[`BALANCED_W_${kind.toUpperCase()}`]!,
        0,
      ) / 100
    );
  };
  const radius = a.rules.constants.TILE!.AUTOMATION_SEARCH_RADIUS!;
  const ends = a.reachable(unit.id);
  const safeRoute = (tile: number) => {
    const owner = a.known(tile)?.owner;
    return (
      a.canTravel(unit, tile) &&
      (owner == null || owner === unit.owner) &&
      view.dangerTo(unit, tile) === 0
    );
  };
  if (
    a
      .hostileMilitary()
      .some(({ tile }) => a.distance(tile, unit.tile) <= ai.BUILDER_RETREAT_RADIUS!)
  ) {
    const home = [...view.cities].sort(
      (x, y) => a.distance(x.tile, unit.tile) - a.distance(y.tile, unit.tile) || x.id - y.id,
    )[0];
    if (!home || home.tile === unit.tile) return;
    const fallback = [...ends]
      .filter(
        ([tile]) =>
          a.distance(tile, home.tile) < a.distance(unit.tile, home.tile) &&
          view.dangerTo(unit, tile) === 0,
      )
      .sort(([x], [y]) => a.distance(x, home.tile) - a.distance(y, home.tile) || x - y)[0];
    if (fallback) attempt(move(unit, fallback[1].path));
    return;
  }
  const planned = new Set(Object.values(a.plans).flatMap((plan) => Object.keys(plan).map(Number)));
  const visibleTiles = a.knownTiles().filter((tile) => a.visibleTile(tile));
  const connected = new Set(
    visibleTiles.flatMap((tile) => {
      const target = a.visibleTile(tile)!;
      const resource = a.resource(tile);
      return target.owner === unit.owner &&
        target.improvement &&
        !target.pillaged &&
        resource &&
        (a.rules.records[resource]?.landImprovement === target.improvement ||
          a.rules.records[resource]?.waterImprovement === target.improvement)
        ? [resource]
        : [];
    }),
  );
  const jobs = visibleTiles
    .flatMap((tile) => {
      const target = a.visibleTile(tile)!;
      if (
        reserved.has(tile) ||
        planned.has(tile) ||
        a.protectedSites.has(tile) ||
        view.dangerTo(unit, tile) > 0 ||
        !view.cities.some(({ tile: center }) => a.distance(center, tile) <= radius)
      )
        return [];
      const reach = ends.get(tile);
      const turns =
        tile === unit.tile || reach?.left
          ? 0
          : Math.max(1, Math.ceil((a.distance(unit.tile, tile) * 4) / Math.max(1, unit.maxMoves)));
      const cost = ai.BUILDER_DISTANCE_COST! * turns * 2;
      const build = (command: Command, score: number) => ({ tile, command, score: score - cost });
      const resource = a.resource(tile);
      const res = resource ? a.rules.records[resource] : undefined;
      const road =
        roads.has(tile) && a.researched.includes('tech.the_wheel')
          ? [
              build(
                { type: 'BuildRoad', civ: unit.owner, unit: unit.id },
                20 * ai.BUILDER_ROAD_SCORE!,
              ),
            ]
          : [];
      if (target.owner !== unit.owner) return road;
      if (target.improvement && target.pillaged)
        return [
          ...road,
          build(
            { type: 'RepairImprovement', civ: unit.owner, unit: unit.id },
            2 * yieldValue(a.rules.records[target.improvement]?.yields),
          ),
        ];
      if (target.improvement) return road;
      const city = view.cities.find(({ id }) => id === target.city);
      const projected = { ...unit, tile, moves: unit.maxMoves, embarked: a.passable(tile, true) };
      const improvements = ((a.rules.order.imp ?? []) as readonly ImprovementId[]).flatMap(
        (improvement) => {
          if (!a.canImprove(projected, improvement)) return [];
          const row = a.rules.records[improvement];
          const housing = Number(row?.housing ?? 0);
          const source =
            (projected.embarked ? res?.waterImprovement : res?.landImprovement) === improvement
              ? resource
              : null;
          const tight = city && a.housing(city) <= city.population + 1;
          const bonus =
            (city?.worked.includes(tile) ? ai.BUILDER_WORKED_BONUS! : 0) +
            (tight && improvement === 'imp.farm' ? ai.HOUSING_JOB_BONUS! : 0) +
            (source && !connected.has(source) && res?.class === 'luxury'
              ? ai.BUILDER_LUXURY_BONUS! +
                (view.cities.some((c) => a.amenities(c) < 0) ? ai.AMENITY_JOB_BONUS! : 0)
              : 0) +
            (source && res?.class === 'strategic' && !a.hasFreeResourceSlot(source)
              ? ai.BUILDER_STRATEGIC_BONUS!
              : 0) +
            (a.improvementEureka(tile, improvement) ? ai.EUREKA_BUILD_BONUS! : 0);
          return [
            build(
              { type: 'BuildImprovement', civ: unit.owner, unit: unit.id, improvement },
              yieldValue(row?.yields) +
                20 * bonus +
                2 * housing * (tight ? ai.HOUSING_VALUE_TIGHT! : ai.HOUSING_VALUE_LOOSE!),
            ),
          ];
        },
      );
      return [...improvements, ...road];
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.tile - b.tile);
  for (const job of jobs) {
    const route = ends.get(job.tile);
    if (job.tile === unit.tile) {
      if (!attempt(job.command)) continue;
    } else if (route) {
      if (!attempt(move(unit, route.path))) continue;
      if (
        getView()
          .automation.ownUnits()
          .some(({ id, tile, moves }) => id === unit.id && tile === job.tile && moves > 0)
      )
        attempt(job.command);
    } else {
      const distances = routesFrom(view, job.tile, safeRoute);
      const fallback = [...ends]
        .filter(
          ([tile, { path }]) =>
            path.every(safeRoute) &&
            (distances.get(tile)?.distance ?? Infinity) <
              (distances.get(unit.tile)?.distance ?? Infinity),
        )
        .sort(([x], [y]) => distances.get(x)!.distance - distances.get(y)!.distance || x - y)[0];
      if (!fallback || !attempt(move(unit, fallback[1].path))) continue;
    }
    reserved.add(job.tile);
    return;
  }
  if (human && !jobs.length) attempt(sleep(unit));
}

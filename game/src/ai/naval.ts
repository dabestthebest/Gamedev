import { referenceUnitRoute, unitSlot, validateCommand } from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Context = Parameters<typeof aiView>[2];
type Queue = Extract<Command, { type: 'SetQueue' }>;
type Train = Extract<Queue['items'][number], { kind: 'unit' }>['id'];
type Attempt = (command: Command | undefined) => boolean;

export function sawHostileShip(view: View) {
  return view.automation
    .hostileMilitary()
    .some(({ type }) => unitSlot(view.automation.rules, type) === 'ship');
}

export function recruitNavy(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  read: () => View,
  attempt: Attempt,
) {
  const view = read();
  const { rules, distance, hostileMilitary, ownUnits } = view.automation;
  const t = rules.constants.AIOPERATIONS!;
  const { coastal, mapType, overseas, protectedQueue } = view.naval;
  if (!coastal.length) return;
  const cls = (type: string) => rules.records[type]?.class;
  const ranged = (type: string) => cls(type) === 'uclass.naval_ranged';
  const ships = hostileMilitary().filter(({ type }) => unitSlot(rules, type) === 'ship');
  const count = (accept: (type: string) => boolean) =>
    ownUnits().filter(({ type }) => accept(type)).length +
    view.cities
      .flatMap(({ queue }) => queue)
      .filter((item) => item.kind === 'unit' && accept(item.id)).length;
  const best = (city: number, range: boolean) =>
    ((rules.order.unit ?? []) as Train[])
      .filter((type) => (range ? ranged(type) : cls(type) === 'uclass.naval_melee'))
      .sort(
        (a, b) =>
          Number(rules.records[b]?.[range ? 'rs' : 'cs']) -
            Number(rules.records[a]?.[range ? 'rs' : 'cs']) || (a < b ? -1 : Number(a > b)),
      )
      .map((id): Queue => ({
        type: 'SetQueue',
        civ,
        city,
        items: [{ kind: 'unit', id }],
        repeat: false,
      }))
      .find((order) => validateCommand(state, order, ctx).ok);
  for (const port of coastal) {
    if (count(ranged) >= Math.ceil(coastal.length / t.NAVAL_RANGED_PER_COASTAL!)) break;
    if (!ships.some(({ tile }) => distance(tile, port.tile) <= t.NAVAL_THREAT_RADIUS!)) continue;
    const city = view.cities
      .filter(
        (city) =>
          !protectedQueue(city, 50) &&
          !city.queue.some((item) => item.kind === 'unit' && ranged(item.id)),
      )
      .toSorted((a, b) => distance(a.tile, port.tile) - distance(b.tile, port.tile) || a.id - b.id);
    city.some(({ id }) => attempt(best(id, true)));
  }
  const share = overseas()
    ? t.NAVAL_SHARE_OVERSEAS!
    : mapType === 'maptype.pangaea'
      ? t.NAVAL_SHARE_PANGAEA!
      : t.NAVAL_SHARE_CONTINENTS!;
  const target = Math.max(
    Number(ships.length > 0 || view.memory?.numbers['naval.hostileSeen'] === 1),
    Math.floor((view.automation.militaryTarget() * share) / 100),
  );
  let rangedCount = count(ranged);
  let meleeCount = count((type) => cls(type) === 'uclass.naval_melee');
  for (const city of view.cities) {
    if (rangedCount + meleeCount >= target) break;
    if (city.queue.length) continue;
    const wantRanged = Math.ceil(target / 2) - rangedCount >= Math.floor(target / 2) - meleeCount;
    const selected = best(city.id, wantRanged) ?? best(city.id, !wantRanged);
    if (!attempt(selected)) continue;
    const item = selected?.items[0];
    if (item?.kind === 'unit' && ranged(item.id)) rangedCount++;
    else meleeCount++;
  }
}

export function positionNavy(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  read: () => View,
  acted: Set<number>,
  attempt: Attempt,
) {
  const view = read();
  const { rules, distance, neighbours, ownUnits, hostileMilitary, passable } = view.automation;
  const t = rules.constants.AIOPERATIONS!;
  const ships = ownUnits()
    .filter(({ type }) => unitSlot(rules, type) === 'ship')
    .sort((a, b) => a.id - b.id);
  const ports = view.naval.coastal.map(({ tile }) => tile);
  const escortTiles = view.naval.escortTiles();
  const threats = hostileMilitary().filter(
    (unit) =>
      unitSlot(rules, unit.type) === 'ship' &&
      ((view.naval.barbarian(unit) &&
        escortTiles.some((at) => distance(at, unit.tile) <= t.NAVAL_ESCORT_RADIUS!)) ||
        ports.some((at) => distance(at, unit.tile) <= t.NAVAL_THREAT_RADIUS!)),
  );
  const op = view.memory?.operation;
  const target = view.memory?.numbers['operation.tile'];
  const blockade = new Set(
    op?.stage === 'siege' && target !== undefined
      ? neighbours(target).filter((tile) => passable(tile, true))
      : [],
  );
  for (const unit of ships) {
    const committed = op?.units.includes(unit.id);
    const retreat = unit.hp < t.SHIP_RETREAT_HP!;
    if (committed && op?.stage !== 'siege' && !retreat) continue;
    if (acted.has(unit.id)) continue;
    if (retreat) acted.add(unit.id);
    if (retreat && ports.includes(unit.tile)) continue;
    if (!retreat && committed && blockade.delete(unit.tile)) continue;
    const goals = retreat
      ? ports
      : committed && blockade.size
        ? [...blockade].filter((tile) => !ships.some((ship) => ship.tile === tile))
        : threats.flatMap(({ tile }) => neighbours(tile).filter((at) => passable(at, true)));
    if (!goals.length || goals.includes(unit.tile)) continue;
    const route = referenceUnitRoute(state, ctx, civ, unit.type, unit.tile, goals, {
      maxTurns: t.MARCH_MAX_TURNS!,
    });
    const paths = read().automation.reachable(unit.id);
    const next = route?.path.findLast(({ tile }) => paths.has(tile));
    if (
      next &&
      attempt({ type: 'MoveUnit', civ, unit: unit.id, path: paths.get(next.tile)!.path })
    ) {
      blockade.delete(next.tile);
      acted.add(unit.id);
    }
  }
}

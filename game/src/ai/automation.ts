import type { Command } from '#rules/api.ts';
import { planTrader } from './trader.ts';
import { builderJob, roadJobs, routesFrom, scoutJob } from './unitJobs.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Attempt = (command: Command | undefined) => boolean;

export function recruitScouts(view: View, attempt: Attempt) {
  const a = view.automation;
  const ai = a.rules.constants.AI!;
  const army = a.ownUnits();
  const naval = (id: string) => a.rules.records[id]?.class === 'uclass.naval_melee';
  const queued = view.cities.flatMap(({ queue }) =>
    queue.flatMap((item) => (item.kind === 'unit' ? [item.id] : [])),
  );
  const reachableWater = (tile: number) => a.passable(tile, true) && a.canEnter(tile);
  const hasCoast = (tile: number) =>
    [...routesFrom(view, tile, reachableWater).keys()].some(
      (at) => reachableWater(at) && view.scoutScore(at).reveals > 0,
    );
  const target = a.mapSize === 'mapsize.large' ? ai.SCOUT_TARGET_LARGE! : ai.SCOUT_TARGET!;
  let scouts =
    army.filter(({ type }) => type === 'unit.scout').length +
    queued.filter((id) => id === 'unit.scout').length;
  let ships = army.filter(({ type }) => naval(type)).length + queued.filter(naval).length;
  const recruitLand = view.turn < ai.SCOUT_RETIRE_TURN!;
  const recruitSea = a.researched.includes('tech.navigation');
  if ((!recruitLand || scouts >= target) && (!recruitSea || ships >= ai.SCOUT_NAVAL_TARGET!))
    return;
  const candidates = view.legal().filter((command) => command.type === 'SetQueue');
  for (const city of view.cities) {
    if (city.queue.length) continue;
    const local = candidates.filter(({ city: id }) => id === city.id);
    if (recruitLand && scouts < target) {
      const scout = local.find(
        ({ items: [item] }) => item?.kind === 'unit' && item.id === 'unit.scout',
      );
      if (attempt(scout)) {
        scouts++;
        continue;
      }
    }
    if (
      ships >= ai.SCOUT_NAVAL_TARGET! ||
      !recruitSea ||
      ![city.tile, ...a.harborTiles(city.id)].some(hasCoast)
    )
      continue;
    const ship = local.find(({ items: [item] }) => item?.kind === 'unit' && naval(item.id));
    if (attempt(ship)) ships++;
  }
}

export function automateUnits(
  view: () => View,
  civ: number,
  human: boolean,
  attempt: Attempt,
  batch: (commands: Command[]) => void,
  reward?: () => void,
  acted?: ReadonlySet<number>,
) {
  const initial = view();
  const reserved = new Set<number>();
  const roads = roadJobs(initial, civ);
  let navalScouts = 0;
  for (const unit of initial.automation.ownUnits().sort((a, b) => a.id - b.id)) {
    if (
      !human &&
      (acted?.has(unit.id) ||
        initial.memory?.operation?.units.includes(unit.id) ||
        initial.memory?.numbers['operation.scout'] === unit.id)
    )
      continue;
    const order = unit.order?.kind;
    const type = initial.automation.rules.records[unit.type];
    if (unit.type === 'unit.builder' && (!human || order === 'automate')) {
      builderJob(view, unit, human, reserved, roads, attempt);
    } else if (unit.type === 'unit.trader' && (!human || order === 'automate')) {
      batch(planTrader(view().automation.trade(unit.id), civ, unit.id));
    } else if (order === 'explore' || (!human && type?.class === 'uclass.recon')) {
      if (attempt(scoutJob(view(), unit, human))) reward?.();
    } else if (
      !human &&
      type?.class === 'uclass.naval_melee' &&
      initial.automation.researched.includes('tech.navigation') &&
      navalScouts < initial.automation.rules.constants.AI!.SCOUT_NAVAL_TARGET!
    ) {
      const command = scoutJob(view(), unit, true);
      if (command?.type === 'MoveUnit' && attempt(command)) {
        navalScouts++;
        reward?.();
      }
    }
  }
}

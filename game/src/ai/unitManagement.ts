import { AI_POWER_X100 } from '#core/_generated/tables.ts';
import type { Command, GameState } from '#rules/api.ts';
import { purchaseBudget } from './civicEconomy.ts';
import { builderJobs, roadJobs } from './unitJobs.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Unit = GameState['units'][number];
type Attempt = (command: Command | undefined) => boolean;
type CityPlans = NonNullable<View['memory']>['cityPlans'];

const promotionOrder: Record<string, readonly string[]> = {
  'uclass.melee': ['battlecry', 'tortoise', 'urban_warfare', 'elite_guard'],
  'uclass.anti_cavalry': ['echelon', 'thrust', 'schiltron', 'choke_points'],
  'uclass.ranged': ['volley', 'arrow_storm', 'garrison', 'suppression'],
  'uclass.siege': ['grape_shot', 'shells', 'crew_weapons', 'forward_observers'],
  'uclass.light_cavalry': ['coursers', 'caparison', 'double_envelopment', 'pursuit'],
  'uclass.heavy_cavalry': ['charge', 'barding', 'marauding', 'breakthrough'],
  'uclass.recon': ['alpine', 'ranger', 'spyglass', 'ambush'],
  'uclass.naval_melee': ['embolon', 'helmsman', 'reinforced_hull', 'auxiliary_ships'],
  'uclass.naval_ranged': [
    'bombardment',
    'line_of_battle',
    'rolling_barrage',
    'coincidence_rangefinding',
  ],
};

export function wantedBuilders(view: View, civ: number, plans: CityPlans) {
  const a = view.automation;
  const def = a.rules.records['unit.builder'];
  if (!def || typeof def.moves !== 'number' || typeof def.charges !== 'number') return 0;
  const roads = roadJobs(view, civ);
  const jobs = new Set<number>();
  for (const city of view.cities) {
    const sample: Unit = {
      id: -1,
      owner: civ,
      type: 'unit.builder',
      tile: city.tile,
      hp: 0,
      moves: def.moves,
      maxMoves: def.moves,
      xp: 0,
      xpBonusPct: 0,
      movesBonus: 0,
      promotions: [],
      embarked: false,
      charges: def.charges,
      order: null,
      homeCity: null,
      createdTurn: view.turn,
      movedTurn: null,
      attackedTurn: null,
      pillagedTurn: null,
      attacksThisTurn: 0,
      movementLocked: false,
      fortifyTurns: 0,
    };
    for (const { tile } of builderJobs(view, sample, jobs, roads, new Map(), plans)) jobs.add(tile);
  }
  return Math.min(
    view.cities.length + 1,
    Math.ceil(jobs.size / a.rules.constants.AI!.BUILDER_JOBS_PER_BUILDER!),
  );
}

export function manageUnits(
  view: () => View,
  civ: number,
  attempt: Attempt,
  purchase = purchaseBudget(view().automation.rules, attempt),
) {
  const initial = view();
  const a = initial.automation;
  const m = initial.management;
  const ai = a.rules.constants.AI!;
  const units = a.ownUnits();
  const xpRank = (l: Unit, r: Unit) => r.xp - l.xp || l.id - r.id;
  const operation = initial.memory?.operation;
  const priority = (u: Unit) => (operation?.units.includes(u.id) ? 2 : Number(m.isGarrison(u)));
  const reserve = 10 * (ai.GOLD_RESERVE_BASE! + ai.GOLD_RESERVE_PER_ERA! * m.era());
  for (const unit of units.toSorted((l, r) => priority(r) - priority(l) || xpRank(l, r))) {
    const upgrade = m.upgrade(unit);
    if (upgrade.ok && m.gold() - upgrade.gold >= reserve)
      purchase({ type: 'UpgradeUnit', civ, unit: unit.id });
  }
  const current = view();
  const legal = current.legal();
  const promotions = legal.filter((command) => command.type === 'Promote');
  for (const unit of current.automation.ownUnits()) {
    const options = promotions.filter((cmd) => cmd.unit === unit.id);
    const garrison =
      m.isGarrison(unit) && options.find(({ promotion }) => promotion === 'promo.tortoise');
    const order = promotionOrder[String(a.rules.records[unit.type]?.class)] ?? [];
    const preferred = order.flatMap((id) =>
      options.filter(({ promotion }) => promotion === `promo.${id}`),
    )[0];
    if (unit.hp <= ai.PROMOTE_HEAL_HP! || !operation?.units.includes(unit.id))
      attempt(garrison || preferred || options[0]);
  }
  const power = (u: Unit) =>
    Math.floor(((AI_POWER_X100[Number(a.rules.records[u.type]?.cs)] ?? 0) * u.hp) / 100);
  const eligible = current.automation.ownUnits().filter((u) => !m.isGarrison(u));
  const unsupplied = new Set(m.shortages().flatMap(({ unsupplied }) => unsupplied));
  const short = eligible
    .filter(({ id }) => unsupplied.has(id))
    .sort((l, r) => power(l) - power(r) || l.id - r.id)
    .find(({ id }) => attempt({ type: 'DisbandUnit', civ, unit: id }));
  if (m.deficitTurns < ai.DEFICIT_DISBAND_MIN_TURNS! || m.goldBalance() >= 0) return;
  const upkeep = (u: Unit) => Number(a.rules.records[u.type]?.upkeep ?? 0);
  const scout = (u: Unit) => Number(a.rules.records[u.type]?.class === 'uclass.recon');
  eligible
    .filter((u) => u !== short && upkeep(u) > 0)
    .sort(
      (l, r) => upkeep(r) - upkeep(l) || scout(r) - scout(l) || power(l) - power(r) || r.id - l.id,
    )
    .some(({ id }) => attempt({ type: 'DisbandUnit', civ, unit: id }));
}

export function spendCharges(view: View, civ: number, plans: CityPlans, attempt: Attempt) {
  const a = view.automation;
  const m = view.management;
  const planned = new Map(
    Object.values(plans).flatMap((plan) =>
      Object.entries(plan).map(([tile, kind]) => [Number(tile), kind] as const),
    ),
  );
  const protectedTile = (unit: Unit, tile: number) =>
    a.protectedSites.has(tile) ||
    view.dangerTo(unit, tile) > 0 ||
    (a.resource(tile) && view.cities.some((city) => city.worked.includes(tile))) ||
    (a.visibleTile(tile)?.feature === 'feat.woods' &&
      a.neighbours(tile).some((next) => planned.get(next) === 'dist.holy_site'));
  const legal = view.legal();
  const units = a.ownUnits().sort((l, r) => l.id - r.id);
  for (const unit of units) {
    if (unit.type !== 'unit.builder' || protectedTile(unit, unit.tile)) continue;
    const city = view.cities.find(({ id }) => id === a.visibleTile(unit.tile)?.city);
    if (!planned.has(unit.tile) && (!city || !m.chopSavesTurn(city, unit.tile))) continue;
    attempt(
      legal.find(
        (cmd) =>
          (cmd.type === 'RemoveFeature' || cmd.type === 'HarvestResource') && cmd.unit === unit.id,
      ),
    );
  }
  const operation = view.memory?.operation;
  const legions = units.filter(
    (unit) =>
      unit.type === 'unit.legion' &&
      unit.charges > 0 &&
      unit.moves > 0 &&
      !(
        operation?.units.includes(unit.id) &&
        ['march', 'sail', 'land', 'siege'].includes(operation.stage)
      ),
  );
  if (!legions.length) return;
  const ai = a.rules.constants.AI!;
  const known = a.knownTiles();
  if (a.researched.includes('tech.machinery')) {
    const borders = known.filter((tile) => {
      const owner = a.known(tile)?.owner;
      return owner != null && m.hostileMajor(owner);
    });
    const forts = known.filter((tile) => {
      const info = a.known(tile);
      return info?.owner === civ && info.improvement === 'imp.fort';
    });
    for (const unit of legions) {
      const targets = [
        ...a.reachable(unit.id),
        [unit.tile, { path: [], left: unit.moves }] as const,
      ]
        .flatMap(([tile, route]) => {
          const info = a.visibleTile(tile);
          if (
            !route.left ||
            info?.owner !== civ ||
            info.improvement ||
            protectedTile(unit, tile) ||
            planned.has(tile) ||
            a.resource(tile) ||
            !borders.some((at) => a.distance(tile, at) <= ai.LEGION_BORDER_RADIUS!) ||
            forts.some((at) => a.distance(tile, at) <= ai.LEGION_FORT_SPACING!) ||
            !a.canImprove({ ...unit, tile, moves: route.left }, 'imp.fort')
          )
            return [];
          return [
            {
              tile,
              route,
              hills: Number(info.relief === 'hills'),
              woods: Number(info.feature === 'feat.woods'),
            },
          ];
        })
        .sort((l, r) => r.hills - l.hills || r.woods - l.woods || l.tile - r.tile);
      const target = targets[0];
      if (!target) continue;
      if (
        target.route.path.length &&
        !attempt({ type: 'MoveUnit', civ, unit: unit.id, path: [...target.route.path] })
      )
        continue;
      if (
        a.ownUnits().some(({ id, tile }) => id === unit.id && tile === target.tile) &&
        attempt({ type: 'BuildImprovement', civ, unit: unit.id, improvement: 'imp.fort' })
      )
        return;
    }
  }
  const roads = roadJobs(view, civ);
  if (
    legions.some(
      (unit) => roads.has(unit.tile) && attempt({ type: 'BuildRoad', civ, unit: unit.id }),
    )
  )
    return;
  legions.some(
    (unit) =>
      planned.has(unit.tile) &&
      !protectedTile(unit, unit.tile) &&
      attempt({ type: 'RemoveFeature', civ, unit: unit.id }),
  );
}

export function adoptPolicies(view: () => View, attempt: Attempt) {
  for (;;) {
    const current = view();
    const { culture, policyOrder } = current.management;
    const { rules } = current.automation;
    const ai = rules.constants.AI!;
    const legal = current.legal().filter((command) => command.type === 'AdoptPolicy');
    const ranked = (rules.order.ptree ?? [])
      .flatMap((tree) => {
        const row = rules.records[tree];
        const slots = row?.policies as readonly string[];
        const next = slots
          .map((policy) => legal.find((cmd) => cmd.policy === policy))
          .find(Boolean);
        if (!next) return [];
        const adopted = slots.filter((policy) =>
          culture?.policies.some((id) => id === policy),
        ).length;
        const focused = (row?.aiFocus as readonly string[] | undefined)?.some(
          (id) => id === current.memory?.focus,
        );
        const rank = policyOrder?.indexOf(tree) ?? -1;
        const score =
          (rank >= 0 ? policyOrder!.length - rank : 0) +
          (focused ? ai.POLICY_FOCUS_BONUS! : 0) +
          (adopted + 1 === slots.length ? ai.POLICY_FINISH_BONUS! : 0);
        return [{ next, opened: adopted > 0, score }];
      })
      .sort((a, b) => b.score - a.score);
    const first = ranked[0];
    const open = ranked.find(({ opened }) => opened);
    if (
      !first ||
      !attempt(open && first.score < open.score + ai.POLICY_SWITCH_MARGIN! ? open.next : first.next)
    )
      return;
  }
}

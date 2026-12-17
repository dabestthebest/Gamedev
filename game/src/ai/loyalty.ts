import { loyaltyOf, referenceUnitRoute, unitSlot } from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import { spawn } from '#rules/units/placement.ts';
import type { purchaseBudget } from './civicEconomy.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Context = Parameters<typeof aiView>[2];
type Unit = GameState['units'][number];
type Attempt = (command: Command) => boolean;
type Purchase = Extract<Command, { type: 'PurchaseItem' }>;
type UnitPurchase = Purchase & { item: Extract<Purchase['item'], { kind: 'unit' }> };

const landMilitary = ({ rules }: Context, unit: Unit) =>
  !unit.embarked &&
  rules.records[unit.type]?.domain === 'land' &&
  unitSlot(rules, unit.type) === 'military';

function needsGarrison(state: Readonly<GameState>, ctx: Context, city: number, garrisoned?: false) {
  const loyalty = loyaltyOf(state, ctx, city, garrisoned);
  return !!loyalty && (loyalty.occupied || loyalty.change.total < 0);
}

export function protectLoyaltyGarrisons(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  warnings: ReadonlySet<number>,
  attempt: Attempt,
): Attempt {
  const retention = (id: number) => {
    const unit = state.units[id];
    if (!unit || unit.owner !== civ || !landMilitary(ctx, unit)) return false;
    const city = state.cities[state.map.tiles[unit.tile]?.city ?? -1];
    return (
      !!city &&
      city.owner === civ &&
      city.tile === unit.tile &&
      (warnings.has(city.id) || needsGarrison(state, ctx, city.id, false))
    );
  };
  return (command) => {
    switch (command.type) {
      case 'MeleeAttack':
      case 'MoveUnit':
      case 'DisbandUnit':
        if (retention(command.unit)) return false;
        break;
      case 'SwapUnits': {
        const { unit, other } = command;
        if (
          (retention(unit) && (!state.units[other] || !landMilitary(ctx, state.units[other]))) ||
          (retention(other) && (!state.units[unit] || !landMilitary(ctx, state.units[unit])))
        )
          return false;
      }
    }
    return attempt(command);
  };
}

export function buyLoyaltyPriorities(
  state: Readonly<GameState>,
  ctx: Context,
  view: View,
  purchase: ReturnType<typeof purchaseBudget>,
) {
  const { rules } = ctx;
  const warnings = view.loyaltyWarnings();
  const threatened = new Set(
    rules.constants.AIPLANNING
      ? view
          .strategy()
          .threat.filter(({ threatened }) => threatened)
          .map(({ city }) => city)
      : [],
  );
  if (!threatened.size && !warnings.size) return;
  const gold = view
    .legal()
    .filter(
      (command): command is Purchase =>
        command.type === 'PurchaseItem' && command.currency === 'gold',
    );
  const cities = view.cities.toSorted((a, b) => a.id - b.id);
  for (const city of cities) {
    if (!threatened.has(city.id)) continue;
    gold
      .filter((command): command is UnitPurchase => {
        const { city: id, item } = command;
        if (id !== city.id || item.kind !== 'unit') return false;
        const cls = rules.records[item.id]?.class;
        return (
          (cls === 'uclass.melee' || cls === 'uclass.anti_cavalry') &&
          spawn(state, rules, city, item.id) === city.tile
        );
      })
      .sort((a, b) => Number(rules.records[b.item.id]?.cs) - Number(rules.records[a.item.id]?.cs))
      .some(purchase);
  }
  for (const city of cities) {
    if (!warnings.has(city.id)) continue;
    const monument = gold.find(
      ({ city: id, item }) =>
        id === city.id && item.kind === 'building' && item.id === 'bld.monument',
    );
    if (monument) purchase(monument);
  }
}

export function moveLoyaltyGarrisons(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  view: () => View,
  attempt: Attempt,
) {
  const initial = view();
  const warnings = initial.loyaltyWarnings();
  const cities = initial.cities
    .filter(({ id }) => warnings.has(id) || needsGarrison(state, ctx, id))
    .sort((a, b) => Number(warnings.has(b.id)) - Number(warnings.has(a.id)) || a.id - b.id);
  const assigned = new Set(
    initial.cities.map(({ id }) => initial.memory?.numbers[`garrison.${id}`]),
  );
  const moved = new Set<number>();
  for (const city of cities) {
    const current = view();
    const a = current.automation;
    const troops = a.ownUnits().filter((unit) => landMilitary(ctx, unit));
    if (troops.some(({ tile }) => tile === city.tile)) continue;
    const plans = troops.flatMap((unit) => {
      if (
        unit.moves <= 0 ||
        unit.movementLocked ||
        assigned.has(unit.id) ||
        current.memory?.operation?.units.includes(unit.id) ||
        initial.cities.some(({ tile }) => tile === unit.tile)
      )
        return [];
      const reach = a.reachable(unit.id);
      const direct = reach.get(city.tile);
      if (direct) return [{ unit, turns: 1, path: direct.path }];
      const route = referenceUnitRoute(state, ctx, civ, unit.type, unit.tile, [city.tile], {
        unitId: unit.id,
        maxTurns: state.map.tiles.length,
        landOnly: true,
        canEnter: (tile) => current.explored(tile),
      });
      const step = route?.path.findLast(({ tile, turn }) => turn === 1 && reach.has(tile));
      return route && step ? [{ unit, turns: route.turns, path: reach.get(step.tile)!.path }] : [];
    });
    for (const { unit, path } of plans.sort((a, b) => a.turns - b.turns || a.unit.id - b.unit.id)) {
      if (!attempt({ type: 'MoveUnit', civ, unit: unit.id, path })) continue;
      assigned.add(unit.id);
      moved.add(unit.id);
      break;
    }
  }
  return moved;
}

import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import { cityYields } from './economy.ts';

export interface TreasuryScratch {
  goldIncome?: Partial<Record<CivId, number>>;
  science?: Partial<Record<CivId, number>>;
}

export function unitUpkeep(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const levied = new Set(
    Object.values(state.cityStates.states).flatMap(({ levy }) =>
      levy?.by === civ && levy.until > state.meta.turn ? levy.units : [],
    ),
  );
  return Object.values(state.units)
    .filter(({ owner, id }) => owner === civ && !levied.has(id))
    .flatMap((unit) => {
      const upkeep = ctx.rules.records[unit.type]?.upkeep;
      return typeof upkeep === 'number' && upkeep > 0 ? [{ unit, upkeep }] : [];
    });
}

export function goldBalance(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  scratch?: TreasuryScratch,
  additionalUnitUpkeep = 0,
) {
  if (state.civs[civ]?.kind !== 'major') return breakdown('T10', []);
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  const income =
    scratch?.goldIncome?.[civ] ??
    (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).reduce(
      (total, { effect, source }) =>
        source.kind === 'belief' &&
        effect.kind === 'yield.flat' &&
        effect.params.yield === 'gold' &&
        typeof effect.params.amount === 'number'
          ? total + effect.params.amount
          : total,
      cities.reduce((total, city) => total + cityYields(state, ctx, city).gold.total, 0),
    );
  const districts = Object.values(state.districts.byTile).filter(
    (district) => district.complete && state.cities[district.city]?.owner === civ,
  );
  const maintenance = (id: string) => {
    const value = ctx.rules.records[id]?.maintenance;
    return typeof value === 'number' ? value : 0;
  };
  const districtsCost = districts.reduce((sum, district) => sum + maintenance(district.type), 0);
  const buildingsCost = districts
    .flatMap(({ buildings }) => buildings)
    .reduce((sum, { id }) => sum + maintenance(id), 0);
  const perUnit = unitUpkeep(state, ctx, civ).reduce(
    (sum, { upkeep }) => sum + upkeep,
    additionalUnitUpkeep,
  );
  const unitBase = Math.floor(
    (perUnit * (ctx.rules.constants.UNIT?.UNIT_UPKEEP_SCALE ?? 100)) / 100,
  );
  const modifier = (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).reduce(
    (sum, { effect }) =>
      effect.kind === 'cost.pct' &&
      !effect.when.length &&
      effect.params.class === 'unitUpkeep' &&
      effect.params.currency === 'gold' &&
      typeof effect.params.pct === 'number'
        ? sum + effect.params.pct
        : sum,
    0,
  );
  return breakdown('T10', [
    breakdownPart('BD_GOLD_INCOME', income),
    breakdownPart('BD_GOLD_BUILDING_MAINT', -buildingsCost, 'add'),
    breakdownPart('BD_GOLD_DISTRICT_MAINT', -districtsCost, 'add'),
    breakdownPart('BD_GOLD_UNIT_UPKEEP', -Math.floor((unitBase * (100 + modifier)) / 100), 'add'),
    breakdownPart(
      'BD_GOLD_CITY_UPKEEP',
      -Math.floor(
        (cities.length * (cities.length - 1) * 10) /
          (ctx.rules.constants.CITY?.CITY_UPKEEP_DIVISOR ?? 2),
      ),
      'add',
    ),
  ]);
}

export function settleTreasury(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  scratch: TreasuryScratch,
) {
  for (const civ of state.civs) {
    if (!civ.alive || civ.kind !== 'major') continue;
    const net = goldBalance(state, ctx, civ.id, scratch).total;
    const shortfall = Math.max(0, -(civ.gold + net));
    addGold(state, ctx, civ.id, net + shortfall, 'round');
    if (!shortfall) {
      civ.deficitTurns = 0;
      continue;
    }
    const science = (scratch.science ??= {});
    science[civ.id] = Math.max(
      0,
      (science[civ.id] ?? 0) -
        shortfall * (ctx.rules.constants.CITY?.DEFICIT_SCIENCE_PER_GOLD ?? 1),
    );
    civ.deficitTurns++;
    ctx.emit(
      { type: 'TreasuryShortfall', civ: civ.id, shortfall },
      { tiles: [], civs: [civ.id], global: false },
    );
    if (civ.deficitTurns < (ctx.rules.constants.CITY?.DEFICIT_DISBAND_TURNS ?? 3)) continue;
    const victim = unitUpkeep(state, ctx, civ.id).sort(
      (a, b) => b.upkeep - a.upkeep || b.unit.id - a.unit.id,
    )[0]?.unit;
    if (!victim) continue;
    delete state.units[victim.id];
    ctx.emit(
      {
        type: 'UnitRemoved',
        unit: victim.id,
        owner: victim.owner,
        unitType: victim.type,
        tile: victim.tile,
        cause: 'deficit',
        by: null,
      },
      { tiles: [victim.tile], civs: [civ.id], global: false },
    );
  }
}

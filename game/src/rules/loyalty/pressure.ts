import { clamp } from '#core/fixed.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CityId, CivId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import { isExplored } from '#rules/visibility/selectors.ts';

export function cityDistance(state: Readonly<GameState>, a: TileIndex, b: TileIndex) {
  const { width } = state.map;
  return hexDistance(toAxial(tileOffset(a, width)), toAxial(tileOffset(b, width)));
}

function pressurePercent(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  let pct = 100;
  for (const { effect } of ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []) {
    if (
      effect.kind === 'loyalty.pressurePct' &&
      effect.scope === 'civ' &&
      typeof effect.params.pct === 'number'
    )
      pct += effectAppliers['loyalty.pressurePct']({ pct: effect.params.pct });
  }
  return Math.max(0, pct);
}

export function pressureContributions(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: Pick<City, 'tile'>,
) {
  const loy = ctx.rules.constants.LOY!;
  const pct = new Map<CivId, number>();
  return Object.values(state.cities)
    .sort((a, b) => a.id - b.id)
    .flatMap((source) => {
      const owner = state.civs[source.owner];
      if (!owner?.alive || owner.kind !== 'major') return [];
      const distance = cityDistance(state, source.tile, city.tile);
      if (distance > loy.LOYALTY_PRESSURE_RANGE!) return [];
      if (!pct.has(owner.id)) pct.set(owner.id, pressurePercent(state, ctx, owner.id));
      return [
        {
          city: source.id,
          civ: owner.id,
          distance,
          population: source.population,
          factor: loy.LOYALTY_PRESSURE_FALLOFF_BASE! - distance,
          pct: pct.get(owner.id)!,
          amount: Math.floor(
            (source.population *
              (loy.LOYALTY_PRESSURE_FALLOFF_BASE! - distance) *
              pct.get(owner.id)!) /
              10,
          ),
        },
      ];
    });
}

export function pressureSources(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: Pick<City, 'tile'>,
) {
  return pressureContributions(state, ctx, city).map(({ city, civ, distance, amount }) => ({
    city,
    civ,
    distance,
    amount,
  }));
}

export function rawPressure(ctx: RulesContext<Ruleset>, own: number, foreign: number) {
  const loy = ctx.rules.constants.LOY!;
  return Math.trunc(
    (loy.LOYALTY_PRESSURE_SCALE! * (own - foreign)) /
      (Math.min(own, foreign) + loy.LOYALTY_PRESSURE_OFFSET!),
  );
}

export function netPressure(ctx: RulesContext<Ruleset>, own: number, foreign: number) {
  const loy = ctx.rules.constants.LOY!;
  const cap = loy.LOYALTY_PRESSURE_CAP!;
  return clamp(rawPressure(ctx, own, foreign), -cap, cap);
}

export function isAllied(state: Readonly<GameState>, a: CivId, b: CivId) {
  return Boolean(state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`]?.alliance);
}

export function citizenPressure(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  viewer?: CivId,
) {
  let own = 0;
  let foreign = 0;
  for (const source of pressureContributions(state, ctx, city)) {
    if (
      viewer !== undefined &&
      source.city !== city.id &&
      !isExplored(state, viewer, state.cities[source.city]!.tile)
    )
      continue;
    if (source.civ === city.owner) own += source.amount;
    else if (!isAllied(state, city.owner, source.civ)) foreign += source.amount;
  }
  return { own, foreign, pressure: netPressure(ctx, own, foreign) };
}

export function freeCityOffers(state: Readonly<GameState>, civ: CivId): CityId[] {
  return Object.keys(state.loyalty.joinOffers)
    .map(Number)
    .filter((city) => state.loyalty.joinOffers[city] === civ)
    .sort((a, b) => a - b);
}

export function freeCityChange(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const loy = ctx.rules.constants.LOY!;
  const barred = state.loyalty.barred[city.id] ?? [];
  const totals = new Map<CivId, number>();
  for (const { civ, amount } of pressureContributions(state, ctx, city)) {
    if (!barred.includes(civ)) totals.set(civ, (totals.get(civ) ?? 0) + amount);
  }
  let target: CivId | null = null;
  let foreign = 0;
  for (const civ of [...totals.keys()].sort((a, b) => a - b)) {
    const total = totals.get(civ)!;
    if (total <= foreign) continue;
    foreign = total;
    target = civ;
  }
  const own = city.population * loy.LOYALTY_PRESSURE_FALLOFF_BASE! * 10;
  const parts = [
    breakdownPart('BD_LOY_FREE_CITY_BASE', loy.FREE_CITY_BASE_CHANGE!),
    breakdownPart('BD_LOY_PRESSURE', 10 * netPressure(ctx, own, foreign), 'add'),
  ];
  const raw = breakdown('T10', parts).total;
  const cap = loy.LOYALTY_CHANGE_CAP!;
  const change = clamp(raw, -cap, cap);
  if (change !== raw) parts.push(breakdownPart('BD_LOY_CAP', change - raw, 'clamp'));
  return { change: breakdown('T10', parts), target };
}

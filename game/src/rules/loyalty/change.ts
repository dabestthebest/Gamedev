import { clamp } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { City } from '#rules/state/types.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import { offerOrJoin, replaceDefenders, revolt } from './freeCities.ts';
import { citizenPressure, freeCityChange } from './pressure.ts';
import { localLoyalty } from './sources.ts';

export function majorChange(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  localConditions?: Parameters<typeof localLoyalty>[3],
) {
  const { pressure } = citizenPressure(state, ctx, city, localConditions?.viewer);
  const local = localLoyalty(state, ctx, city, localConditions);
  const parts = [breakdownPart('BD_LOY_PRESSURE', pressure * 10)];
  for (const [label, value] of [
    ['BD_LOY_AMENITIES', local.amenities],
    ['BD_LOY_GARRISON', local.garrison],
    ['BD_LOY_OCCUPATION', local.occupation],
    ['BD_LOY_RELIGION', local.religion],
    ['BD_LOY_STARVING', local.starvation],
  ] as const)
    if (value) parts.push(breakdownPart(label, value, 'add'));
  for (const { amount, source } of local.effects)
    parts.push(breakdownPart(source.id, amount, 'add', source));
  const total = breakdown('T10', parts).total;
  const cap = ctx.rules.constants.LOY!.LOYALTY_CHANGE_CAP!;
  const delta = clamp(total, -cap, cap);
  if (delta !== total) parts.push(breakdownPart('BD_LOY_CAP', delta - total, 'clamp'));
  return breakdown('T10', parts);
}

export function protectedCity(state: Readonly<GameState>, city: City) {
  return (
    state.civs.some((civ) => civ.kind === 'major' && civ.originalCapital === city.id) ||
    (state.districts.byTile[city.tile]?.buildings.some(({ id }) => id === 'bld.palace') ?? false)
  );
}

export function turnsToZero(value: number, delta: number, protectedFromRevolt = false) {
  return delta < 0 && !protectedFromRevolt ? Math.ceil(value / -delta) : null;
}

export function tickLoyalty(state: GameState, ctx: RulesContext<Ruleset>) {
  const loy = ctx.rules.constants.LOY!;
  const changes = Object.keys(state.loyalty.cities)
    .map(Number)
    .sort((a, b) => a - b)
    .flatMap<{
      city: City;
      delta: number;
      target: number | null;
      free: boolean;
      withoutReligion: number | undefined;
    }>((id) => {
      const city = state.cities[id];
      if (!city) return [];
      const free = state.civs[city.owner]?.kind === 'freeCities';
      if (city.captureChoice || state.loyalty.joinOffers[id] !== undefined)
        return [{ city, delta: 0, target: null, free, withoutReligion: undefined }];
      if (!free) {
        const change = majorChange(state, ctx, city);
        const cap = loy.LOYALTY_CHANGE_CAP!;
        const withoutReligion = ctx.observeRevolt
          ? clamp(
              change.parts.reduce(
                (sum, { label, value }) =>
                  label === 'BD_LOY_RELIGION' || label === 'BD_LOY_CAP' ? sum : sum + value,
                0,
              ),
              -cap,
              cap,
            )
          : undefined;
        return [{ city, delta: change.total, target: null, free, withoutReligion }];
      }
      const { change, target } = freeCityChange(state, ctx, city);
      return [{ city, delta: change.total, target, free, withoutReligion: undefined }];
    });
  const changedOwner = new Set<number>();
  for (const { city, delta, target, free, withoutReligion } of changes) {
    const record = state.loyalty.cities[city.id]!;
    const previous = record.value;
    const floor = protectedCity(state, city) ? loy.LOYALTY_PROTECTED_FLOOR! : 0;
    const next = clamp(record.value + delta, floor, loy.LOYALTY_MAX!);
    record.lastDelta = next - record.value;
    record.value = next;
    if (next !== 0 || delta >= 0) continue;
    if (!free) {
      revolt(state, ctx, city, withoutReligion !== undefined && previous + withoutReligion > 0);
      changedOwner.add(city.id);
    } else if (target !== null) offerOrJoin(state, ctx, city, target);
  }
  for (const { city, free } of changes) {
    if (free || changedOwner.has(city.id)) continue;
    const { value, lastDelta } = state.loyalty.cities[city.id]!;
    const turnsToRevolt = turnsToZero(value, lastDelta, protectedCity(state, city));
    if (turnsToRevolt !== null && turnsToRevolt <= loy.LOYALTY_WARN_TURNS!)
      ctx.emit(
        { type: 'LoyaltyWarning', city: city.id, turnsToRevolt },
        { tiles: [], civs: [city.owner], global: false },
      );
  }
  replaceDefenders(state, ctx);
}

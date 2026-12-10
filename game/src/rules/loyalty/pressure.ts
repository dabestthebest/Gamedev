import { clamp } from '#core/fixed.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';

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

export function pressureSources(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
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

export function netPressure(ctx: RulesContext<Ruleset>, own: number, foreign: number) {
  const loy = ctx.rules.constants.LOY!;
  const cap = loy.LOYALTY_PRESSURE_CAP!;
  return clamp(
    Math.trunc(
      (loy.LOYALTY_PRESSURE_SCALE! * (own - foreign)) /
        (Math.min(own, foreign) + loy.LOYALTY_PRESSURE_OFFSET!),
    ),
    -cap,
    cap,
  );
}

export function citizenPressure(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
) {
  let own = 0;
  let foreign = 0;
  for (const source of pressureSources(state, ctx, city)) {
    if (source.civ === city.owner) own += source.amount;
    else {
      const key =
        `${Math.min(city.owner, source.civ)}:${Math.max(city.owner, source.civ)}` as const;
      if (!state.diplomacy.pairs[key]?.alliance) foreign += source.amount;
    }
  }
  return { own, foreign, pressure: netPressure(ctx, own, foreign) };
}

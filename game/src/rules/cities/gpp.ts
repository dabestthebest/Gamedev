import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import {
  activeDistricts,
  baseDistrictType,
  districtGreatPersonPoints,
} from '#rules/districts/selectors.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { ActiveEffect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { GreatPersonClassId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import { wonderEffects } from '#rules/wonders/effects.ts';

export function civGreatPersonBonuses(effects: readonly ActiveEffect[]) {
  return effects.flatMap(({ effect, source }) => {
    const { class: cls, amount } = effect.params;
    return effect.kind === 'gpp.flat' && typeof cls === 'string' && typeof amount === 'number'
      ? [{ cls: cls as GreatPersonClassId, amount, source }]
      : [];
  });
}

export function cityGreatPersonPoints(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
) {
  const base = districtGreatPersonPoints(state, ctx.rules, city.id);
  const districts = activeDistricts(state, ctx.rules, city.id);
  const civ = city.owner;
  const effects = collectEffects(
    state,
    ctx,
    { kind: 'city', city: city.id },
    {
      content: wonderEffects,
      providers: ctx.providedEffects
        ? [
            () =>
              ctx.providedEffects!(state, ctx, { kind: 'city', city: city.id }).filter(
                ({ source }) => source.kind !== 'wonder',
              ),
            () =>
              ctx.providedEffects!(state, ctx, { kind: 'civ', civ }).filter(
                ({ effect }) => effect.kind === 'gpp.pct',
              ),
          ]
        : [],
      testCondition: () => false,
    },
  );
  const points: Partial<Record<GreatPersonClassId, ReturnType<typeof breakdown>>> = {};
  for (const cls of (ctx.rules.order.gp ?? []) as GreatPersonClassId[]) {
    const parts = [...(base[cls]?.parts ?? [])];
    let percent = 0;
    for (const { effect, source } of effects) {
      const { amount, class: effectClass, districts: types, pct } = effect.params;
      if (effectClass !== undefined && effectClass !== cls) continue;
      if (effect.kind === 'gpp.flat' && typeof amount === 'number')
        parts.push(breakdownPart(source.id, effectAppliers['gpp.flat'](amount), 'add', source));
      if (effect.kind === 'gpp.perDistrict' && typeof amount === 'number') {
        const count = districts.filter(
          ({ type }) =>
            ctx.rules.records[type]?.gpClass === cls &&
            (!Array.isArray(types) || types.includes(baseDistrictType(ctx.rules, type))),
        ).length;
        if (count)
          parts.push(
            breakdownPart(
              source.id,
              effectAppliers['gpp.perDistrict'](amount, count),
              'add',
              source,
            ),
          );
      }
      if (effect.kind === 'gpp.pct' && typeof pct === 'number') percent += pct;
    }
    const subtotal = breakdown('T10', parts).total;
    const modified = effectAppliers['gpp.pct'](subtotal, percent);
    if (percent) parts.push(breakdownPart('BD_GPP_PCT', modified - subtotal, 'add'));
    if (modified < 0) parts.push(breakdownPart('BD_GPP_MIN', -modified, 'clamp'));
    if (parts.length) points[cls] = breakdown('T10', parts);
  }
  return points;
}

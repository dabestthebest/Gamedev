import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { amenities } from '#rules/cities/amenities.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { activeBuildings } from '#rules/cities/specialists.ts';
import { policyEffectsWithGarrison } from '#rules/culture/effects.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { atWar } from '#rules/movement/zoc.ts';
import { majority } from '#rules/religion/followers.ts';
import { foundedReligion } from '#rules/religion/founding.ts';
import type { City } from '#rules/state/types.ts';
export function occupied(state: Readonly<GameState>, city: City) {
  const { how, from } = city.acquired;
  return (
    how === 'captured' &&
    from !== null &&
    state.civs[from]?.alive === true &&
    state.civs[from]?.kind === 'major' &&
    atWar(state, city.owner, from)
  );
}

export function localLoyalty(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  forecast?: {
    garrisoned: boolean;
    previousOwnerKeepsCity?: boolean | undefined;
    viewer?: number;
  },
) {
  const loy = ctx.rules.constants.LOY!;
  const garrisoned =
    forecast?.garrisoned ?? conditionEvaluators['city.garrisoned'](state, ctx.rules, city);
  const beforeCapture = forecast?.previousOwnerKeepsCity !== undefined;
  const amenity = beforeCapture ? null : amenities(state, ctx, city);
  const level = amenity?.unrest
    ? 'UNREST'
    : amenity?.yield === 20
      ? 'ECSTATIC'
      : amenity?.yield === 10
        ? 'HAPPY'
        : amenity?.yield === -10
          ? 'DISPLEASED'
          : amenity?.yield === -20
            ? 'UNHAPPY'
            : null;
  const effects = collectEffects(
    state,
    ctx,
    { kind: 'city', city: city.id },
    {
      content: () =>
        activeBuildings(state, ctx.rules, city).flatMap(({ id }) =>
          ((ctx.rules.records[id]?.effects ?? []) as Effect[])
            .filter(({ scope }) => scope === 'thisCity')
            .map((effect) => ({
              effect,
              source: { kind: 'building', id, civ: city.owner, city: city.id },
            })),
        ),
      providers: ctx.providedEffects
        ? [
            (state, ctx, target) => {
              const supplied = ctx.providedEffects!(state, ctx, target);
              if (!forecast) return supplied;
              const effects = [
                ...supplied.filter(({ source }) => !['policy', 'policyTree'].includes(source.kind)),
                ...policyEffectsWithGarrison(state, ctx, target, forecast.garrisoned),
              ];
              return beforeCapture
                ? effects.filter(({ effect }) => effect.scope === 'allCities')
                : effects;
            },
          ]
        : [],
      testCondition: ({ kind, params }) =>
        (kind === 'city.garrisoned' && garrisoned) ||
        (kind === 'city.acquired' &&
          Array.isArray(params.in) &&
          conditionEvaluators['city.acquired'](city.acquired, params.in)),
    },
  );
  const religion = foundedReligion(state, city.owner)?.id;
  const cityReligion = majority(state, city.id);
  return {
    amenities: level ? loy[`LOYALTY_AMENITY_${level}`]! : 0,
    garrison: garrisoned ? loy.LOYALTY_GARRISON! : 0,
    occupation:
      forecast?.previousOwnerKeepsCity !== false &&
      occupied(state, city) &&
      !garrisoned &&
      !effects.some(
        ({ effect }) =>
          effect.kind === 'loyalty.occupationImmune' &&
          effectAppliers['loyalty.occupationImmune'](),
      )
        ? loy.LOYALTY_OCCUPATION!
        : 0,
    religion:
      religion && cityReligion
        ? religion === cityReligion
          ? loy.LOYALTY_RELIGION_OWN!
          : loy.LOYALTY_RELIGION_OTHER!
        : 0,
    starvation:
      !beforeCapture && cityYields(state, ctx, city).food.total < 0 ? loy.LOYALTY_STARVING! : 0,
    effects: effects.flatMap(({ effect, source }) =>
      effect.kind === 'loyalty.flat' && typeof effect.params.amount === 'number'
        ? [{ source, amount: effectAppliers['loyalty.flat']({ amount: effect.params.amount }) }]
        : [],
    ),
  };
}

import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { City } from '#rules/state/types.ts';
import { civEra } from '#rules/tech/selectors.ts';

export function religiousQuote(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  kind: 'unitReligious' | 'inquisition',
) {
  const rel = ctx.rules.constants.REL!;
  const era = Number(ctx.rules.records[civEra(state, ctx, city.owner)]?.eraIndex ?? 0);
  const base = rel.MISSIONARY_BASE_FAITH! + rel.MISSIONARY_FAITH_PER_ERA! * Math.max(0, era - 1);
  const discount = [
    ...(ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []),
    ...(ctx.providedEffects?.(state, ctx, { kind: 'civ', civ: city.owner }) ?? []),
  ]
    .filter(({ effect }) => effect.when.length === 0)
    .reduce(
      (total, { effect: { kind: effect, params } }) =>
        effect === 'cost.pct' &&
        params.class === kind &&
        params.currency === 'faith' &&
        params.district === undefined &&
        (params.item === undefined ||
          (kind === 'unitReligious' &&
            Array.isArray(params.item) &&
            params.item.includes('unit.missionary'))) &&
        typeof params.pct === 'number'
          ? total + params.pct
          : total,
      0,
    );
  const floor = rel.RELIGIOUS_DISCOUNT_FLOOR!;
  return {
    price: Math.max(1, Math.floor((base * (100 + Math.max(floor, discount))) / 1000)) * 10,
    atFloor: discount <= floor,
  };
}

export const religiousPrice = (...args: Parameters<typeof religiousQuote>) =>
  religiousQuote(...args).price;

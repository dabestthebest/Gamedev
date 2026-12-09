import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, UnitTypeId } from '#rules/state/ids.ts';

export function initialCharges(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  unitType: UnitTypeId,
  base: number,
) {
  if (unitType === 'unit.legion') return ctx.rules.constants.CIV?.LEGION_CHARGES ?? 1;
  if (unitType !== 'unit.builder') return base;
  const effects = collectEffects(
    state,
    ctx,
    { kind: 'civ', civ },
    {
      content: () => [],
      providers: [(s, c, target) => c.providedEffects?.(s, c, target) ?? []],
      testCondition: () => false,
    },
  );
  return effects.reduce((charges, { effect }) => {
    if (
      effect.kind !== 'charges.flat' ||
      typeof effect.params.amount !== 'number' ||
      typeof effect.params.unitType !== 'string'
    )
      return charges;
    return (
      charges +
      (effectAppliers['charges.flat'](
        {
          unitType: effect.params.unitType as UnitTypeId,
          amount: effect.params.amount,
        },
        unitType,
      ) ?? 0)
    );
  }, base);
}

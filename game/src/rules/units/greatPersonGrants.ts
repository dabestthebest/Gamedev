import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Effect, EffectTarget } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { unitSlot } from '#rules/movement/stack.ts';
import { grantPromotionLevel } from './experience.ts';

export function applyGreatPersonRangeGrant(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  target: EffectTarget,
  effect: Effect,
) {
  const { kind, domain, levels } = effect.params;
  if (
    target.kind !== 'tile' ||
    effect.kind !== 'grant' ||
    (kind !== 'promote' && kind !== 'heal') ||
    (domain !== 'land' && domain !== 'naval')
  )
    return;
  const slot = domain === 'naval' ? 'ship' : 'military';
  const axial = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  const center = axial(target.tile);
  const range = ctx.rules.constants.GP!.GP_EFFECT_RANGE!;
  const maxHp = ctx.rules.constants.UNIT?.UNIT_MAX_HP ?? 100;
  for (const unit of Object.values(state.units).sort((a, b) => a.id - b.id)) {
    if (
      unit.owner !== target.civ ||
      unit.hp <= 0 ||
      unitSlot(ctx.rules, unit.type) !== slot ||
      hexDistance(center, axial(unit.tile)) > range
    )
      continue;
    if (kind === 'promote') {
      for (let level = 0; typeof levels === 'number' && level < levels; level++)
        grantPromotionLevel(state, ctx, unit);
    } else if (unit.hp < maxHp) {
      const amount = maxHp - unit.hp;
      unit.hp = maxHp;
      ctx.emit(
        { type: 'UnitHealed', unit: unit.id, amount },
        { civs: [unit.owner], tiles: [unit.tile], global: false },
      );
    }
  }
}

import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Combatant } from '#rules/combat/events.ts';
import { districtActive } from '#rules/districts/selectors.ts';
import type { ActiveEffect, Effect, EffectTarget } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isLand, neighbours } from '#rules/map/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { resourcesOf } from '#rules/tiles/resources.ts';
import { createUnit, unitSlot } from '#rules/units/placement.ts';

function effectsFor(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  const owner = state.civs[civ];
  const id = owner?.civType;
  if (!owner?.alive || !id) return [];
  return ((rules.civs?.[id]?.effects ?? []) as Effect[]).map((effect): ActiveEffect => ({
    effect,
    source: { kind: 'civAbility', id, civ, city: null },
  }));
}

export function civAbilityDynamics<R>(
  state: Readonly<GameState>,
  context: RulesContext<R>,
  target: EffectTarget,
): ActiveEffect[] {
  const ctx = context as RulesContext<Ruleset>;
  if (!ctx.rules.civs) return [];
  const civ =
    target.kind === 'unit'
      ? state.units[target.unit]?.owner
      : target.kind === 'city'
        ? state.cities[target.city]?.owner
        : target.kind === 'civ' || target.kind === 'tile'
          ? target.civ
          : undefined;
  if (civ === undefined) return [];
  const results: ActiveEffect[] = [];
  for (const { effect, source } of effectsFor(state, ctx.rules, civ)) {
    const { params } = effect;
    if (target.kind === 'civ' && ['luxury.reach', 'special'].includes(effect.kind))
      results.push({ effect, source });
    if (target.kind === 'unit' && effect.kind === 'combat.strengthPerLuxury') {
      const unit = state.units[target.unit]!;
      if (!['military', 'ship'].includes(unitSlot(ctx.rules, unit.type))) continue;
      const count = Object.entries(resourcesOf(state, ctx, civ)).filter(
        ([id, copies]) => (copies ?? 0) > 0 && ctx.rules.records[id]?.class === 'luxury',
      ).length;
      const amount = Math.min(Number(params.max), Number(params.amountPer) * count);
      if (amount)
        results.push({
          source,
          effect: { ...effect, kind: 'combat.strength', params: { amount } },
        });
    }
    if (
      target.kind === 'tile' &&
      effect.kind === 'yield.perAdjacentDistrict' &&
      typeof params.yield === 'string'
    ) {
      const tile = state.map.tiles[target.tile];
      if (tile?.owner !== civ || tile.pillaged || tile.improvement !== params.improvement) continue;
      const n = neighbours(state, target.tile).filter((at) => {
        const district = state.districts.byTile[at];
        return (
          district &&
          districtActive(state, ctx.rules, district) &&
          district.type === params.district &&
          state.cities[district.city]?.owner === civ
        );
      }).length;
      if (n)
        results.push({
          source,
          effect: {
            ...effect,
            kind: 'yield.flat',
            params: { yield: params.yield, amount: n * Number(params.amount) },
          },
        });
    }
    if (
      target.kind === 'city' &&
      effect.kind === 'yield.pctPerSuzerainty' &&
      typeof params.yield === 'string'
    ) {
      const n = Object.entries(state.cityStates.states).filter(
        ([seat, { suzerain }]) => state.civs[Number(seat)]?.alive && suzerain === civ,
      ).length;
      if (n)
        results.push({
          source,
          effect: {
            ...effect,
            kind: 'yield.pct',
            params: { yield: params.yield, pct: n * Number(params.pct) },
          },
        });
    }
  }
  return results;
}

export function eagleCaptive(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  eagle: Combatant,
  victim: Combatant,
) {
  if (
    eagle.unitType !== 'unit.eagle_warrior' ||
    eagle.killed ||
    !victim.killed ||
    !['major', 'cityState'].includes(state.civs[victim.civ]?.kind ?? '') ||
    !(ctx.rules.records[eagle.unitType]?.effects as Effect[] | undefined)?.some(
      ({ kind, params }) => kind === 'special' && params.handler === 'eagleWarriorCapture',
    )
  )
    return;
  const charges = initialCharges(
    state,
    ctx,
    eagle.civ,
    'unit.builder',
    ctx.rules.constants.CIV!.EAGLE_BUILDER_CHARGES!,
  );
  for (const tile of new Set([victim.tile, eagle.tile])) {
    if (!isLand(state, tile)) continue;
    if (
      createUnit(state, ctx, {
        owner: eagle.civ,
        type: 'unit.builder',
        tile,
        charges,
        xpBonusPct: 0,
        movesBonus: 0,
        homeCity: null,
        cause: 'ability',
      })
    )
      return;
  }
}

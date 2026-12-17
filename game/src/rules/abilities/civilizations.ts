import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Combatant } from '#rules/combat/events.ts';
import { districtActive } from '#rules/districts/selectors.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { ActiveEffect, Effect, EffectTarget } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isLand, isPassableLand, neighbours } from '#rules/map/selectors.ts';
import { majority } from '#rules/religion/followers.ts';
import { foundedReligion } from '#rules/religion/founding.ts';
import type { CityId, CivId } from '#rules/state/ids.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { resourcesOf } from '#rules/tiles/resources.ts';
import { addRoad } from '#rules/tiles/roads.ts';
import { establishTradingPost } from '#rules/trade/shuttle.ts';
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
    if (
      target.kind === 'civ' &&
      ['luxury.reach', 'special', 'tradeRoute.yield', 'greatPerson.reserveLastProphet'].includes(
        effect.kind,
      )
    )
      results.push({ effect, source });
    if (target.kind === 'unit' && effect.kind === 'moves.flat') results.push({ effect, source });
    if (
      target.kind === 'civ' &&
      effect.kind === 'yield.perForeignFollowingCity' &&
      typeof params.amount === 'number' &&
      typeof params.yield === 'string'
    ) {
      const religion = foundedReligion(state, civ);
      const count = religion
        ? Object.values(state.cities).filter(
            ({ id, owner }) => owner !== civ && majority(state, id) === religion.id,
          ).length
        : 0;
      if (count)
        results.push({
          source,
          effect: {
            ...effect,
            kind: 'yield.flat',
            params: {
              yield: params.yield,
              amount: effectAppliers['yield.perForeignFollowingCity'](
                { amount: params.amount },
                count,
              ),
            },
          },
        });
    }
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

export function romeFounding(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  city: CityId,
) {
  const ability = effectsFor(state, ctx.rules, civ).find(
    ({ effect }) => effect.kind === 'special' && effect.params.handler === 'romeFreeMonument',
  );
  if (ability) {
    ctx.emit(
      {
        type: 'EffectGranted',
        target: { kind: 'city', city },
        effect: {
          kind: 'building',
          scope: 'thisCity',
          params: { buildings: ['bld.monument'], cities: { kind: 'target' }, goldFallback: false },
          when: [],
        },
        source: ability.source,
      },
      { tiles: [], civs: [civ], global: false },
    );
  }
  romeCityLinks(state, ctx, civ, city);
}

export function romeCityLinks(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  city: CityId,
) {
  if (
    !effectsFor(state, ctx.rules, civ).some(
      ({ effect }) => effect.kind === 'special' && effect.params.handler === 'romeCityLinks',
    )
  )
    return;
  establishTradingPost(state, ctx, civ, city);
  const origin = state.cities[city]!.tile;
  const distances = new Map([[origin, 0]]);
  const queue = [origin];
  for (const tile of queue) {
    const distance = distances.get(tile)!;
    if (distance >= ctx.rules.constants.CIV!.ROME_ROAD_RANGE!) break;
    for (const next of neighbours(state, tile)) {
      const { owner, naturalWonder } = state.map.tiles[next]!;
      if (
        distances.has(next) ||
        !isPassableLand(state, next) ||
        naturalWonder ||
        (owner !== null && owner !== civ)
      )
        continue;
      distances.set(next, distance + 1);
      queue.push(next);
    }
  }
  const nearest = Object.values(state.cities)
    .filter(({ id, owner, tile }) => id !== city && owner === civ && distances.has(tile))
    .sort((a, b) => distances.get(a.tile)! - distances.get(b.tile)! || a.id - b.id)[0];
  if (!nearest) return;
  let tile = nearest.tile;
  for (;;) {
    addRoad(state, ctx, tile, 'city');
    const distance = distances.get(tile)!;
    if (!distance) break;
    tile = Math.min(
      ...neighbours(state, tile).filter((next) => distances.get(next) === distance - 1),
    );
  }
}

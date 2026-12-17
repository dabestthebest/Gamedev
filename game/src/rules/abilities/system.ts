import { pctOf } from '#core/fixed.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Combatant } from '#rules/combat/events.ts';
import { hasBuilding } from '#rules/districts/buildings.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { ActiveEffect, EffectProvider } from '#rules/effects/types.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { BuildingId, CivId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { refreshSeenTile } from '#rules/visibility/memory.ts';
import { fogState } from '#rules/visibility/selectors.ts';
import { civAbilityDynamics, eagleCaptive, romeCityLinks, romeFounding } from './civilizations.ts';

type PolicyHandler = 'honorKillCulture' | 'honorKillGold' | 'honorCampAlert' | 'legalismMonuments';
const scope = (civ: CivId) => ({ tiles: [], civs: [civ], global: false });

function active(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  handler: PolicyHandler,
  policy?: string,
) {
  return ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }).find(({ effect, source }) => {
    const key = effect.params.handler;
    return (
      effect.kind === 'special' &&
      !effect.when.length &&
      typeof key === 'string' &&
      effectAppliers.special({ handler: key }, handler) &&
      (policy === undefined || (source.kind === 'policy' && source.id === policy))
    );
  });
}

function grantKillReward(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  killer: CivId,
  victim: Combatant,
) {
  if (!victim.killed || !victim.unitType || killer === victim.civ) return;
  const row = ctx.rules.records[victim.unitType];
  const constants = ctx.rules.constants.POL;
  const culture =
    typeof row?.cs === 'number' ? pctOf(10 * row.cs, constants?.HONOR_KILL_CULTURE_PCT ?? 50) : 0;
  const gold =
    state.civs[victim.civ]?.kind !== 'barbarian' && typeof row?.cost === 'number'
      ? pctOf(row.cost, constants?.HONOR_KILL_GOLD_PCT ?? 25)
      : 0;
  for (const [kind, handler, amount] of [
    ['culture', 'honorKillCulture', culture],
    ['gold', 'honorKillGold', gold],
  ] as const) {
    const ability = amount > 0 && active(state, ctx, killer, handler);
    if (ability)
      ctx.emit(
        {
          type: 'EffectGranted',
          target: { kind: 'civ', civ: killer },
          effect: { kind, scope: 'civ', params: { amount }, when: [] },
          source: ability.source,
        },
        scope(killer),
      );
  }
}

function grantMonuments(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  cities: readonly City[],
  ability: ActiveEffect,
  founding: boolean,
) {
  const building = ability.effect.params.building;
  if (typeof building !== 'string' || !building.startsWith('bld.')) return;
  const stat = 'abilities.legalism_monuments';
  const limit = ctx.rules.constants.POL?.LEGALISM_MONUMENTS ?? 3;
  for (const city of cities) {
    const n = state.stats[civ]?.[stat] ?? 0;
    if (n >= limit) break;
    if (!founding && hasBuilding(state, ctx.rules, city, building as BuildingId)) continue;
    (state.stats[civ] ??= {})[stat] = n + 1;
    ctx.emit(
      {
        type: 'EffectGranted',
        target: { kind: 'city', city: city.id },
        effect: {
          kind: 'building',
          scope: 'thisCity',
          params: { buildings: [building], cities: { kind: 'target' }, goldFallback: false },
          when: [],
        },
        source: ability.source,
      },
      scope(civ),
    );
  }
}

function alertExplorers(state: GameState, ctx: RulesContext<Ruleset>, tile: TileIndex) {
  for (const { id: civ, alive, kind } of state.civs) {
    if (
      !alive ||
      kind !== 'major' ||
      fogState(state, ctx, civ, tile) === 'unexplored' ||
      !active(state, ctx, civ, 'honorCampAlert')
    )
      continue;
    refreshSeenTile(state, ctx, civ, tile);
    ctx.emit({ type: 'CampAlerted', civ, tile }, scope(civ));
  }
}

const system = {
  id: 'abilities',
  order: 210,
  commands: {},
  reactions: {
    CombatResolved(state, { kind, attacker, defender }, ctx) {
      if (
        (kind !== 'melee' && kind !== 'ranged' && kind !== 'bombard') ||
        attacker.kind !== 'unit' ||
        defender.kind !== 'unit'
      )
        return;
      grantKillReward(state, ctx, attacker.civ, defender);
      grantKillReward(state, ctx, defender.civ, attacker);
      eagleCaptive(state, ctx, attacker, defender);
      eagleCaptive(state, ctx, defender, attacker);
    },
    CivEraEntered(state, { civ, era }, ctx) {
      const ability = civAbilityDynamics(state, ctx, { kind: 'civ', civ }).find(
        ({ effect }) =>
          effect.kind === 'special' &&
          effect.params.handler === 'freePolicyOnEra' &&
          effect.params.era === era,
      );
      if (!ability) return;
      const stat = 'abilities.free_policy_on_era';
      const stats = (state.stats[civ] ??= {});
      if (stats[stat]) return;
      stats[stat] = 1;
      ctx.emit(
        {
          type: 'EffectGranted',
          target: { kind: 'civ', civ },
          effect: {
            kind: 'grant',
            scope: 'civ',
            params: { freePolicy: Number(ability.effect.params.amount) },
            when: [],
          },
          source: ability.source,
        },
        scope(civ),
      );
    },
    CampCreated(state, { tile }, ctx) {
      alertExplorers(state, ctx, tile);
    },
    PolicyAdopted(state, { civ, policy }, ctx) {
      const ability = active(state, ctx, civ, 'legalismMonuments', policy);
      if (ability)
        grantMonuments(
          state,
          ctx,
          civ,
          Object.values(state.cities)
            .filter(({ owner }) => owner === civ)
            .sort((a, b) => a.id - b.id),
          ability,
          false,
        );
    },
    CityFounded(state, { civ, city }, ctx) {
      romeFounding(state, ctx, civ, city);
      const record = state.cities[city];
      const ability = record && active(state, ctx, civ, 'legalismMonuments');
      if (record && ability) grantMonuments(state, ctx, civ, [record], ability, true);
    },
    CityTransferred(state, { to, city }, ctx) {
      romeCityLinks(state, ctx, to, city);
    },
  },
  settle: null,
  invariants: [],
  roundSteps: {},
  effectProviders: [civAbilityDynamics],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: EffectProvider[];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

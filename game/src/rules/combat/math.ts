import { COMBAT_BASE_X100 } from '#core/_generated/tables.ts';
import { clamp, roundHalfUp } from '#core/fixed.ts';
import { int } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { Tile, Unit } from '#rules/state/types.ts';
import { breakdownPart } from '#rules/tiles/selectors.ts';
import { canFortify, unitSlot } from '#rules/units/placement.ts';
import { combatConstant as number, hostile } from './cityDefense.ts';

export function damage(rules: Ruleset, hp: number, margin: number, roll: number) {
  const base = COMBAT_BASE_X100[clamp(margin, -100, 100) + 100]!;
  return Math.min(
    hp,
    Math.max(number(rules, 'COMBAT_MIN_DAMAGE', 1), roundHalfUp(base * roll, 10000)),
  );
}

export const drawCombat = (state: GameState, rules: Ruleset) =>
  int(
    state.meta.rng.combat,
    number(rules, 'COMBAT_ROLL_MIN', 90),
    number(rules, 'COMBAT_ROLL_MAX', 110),
  );

export function strengthBreakdown(parts: ReturnType<typeof breakdownPart>[]) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (total < 1) parts.push(breakdownPart('clamp', 1 - total, 'clamp'));
  return { unit: 'int' as const, parts, total: Math.max(1, total) };
}

export const woundPenalty = (rules: Ruleset, hp: number, maxHp: number) =>
  Math.min(
    number(rules, 'WOUND_PENALTY_MAX', 10),
    Math.floor((105 - Math.floor((100 * hp) / maxHp)) / 10),
  );

export function wonderStrength(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, unit: Unit) {
  return localStrength(state, ctx, unit, false);
}

export function localStrength(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  includeAuras = true,
) {
  return (ctx.providedEffects?.(state, ctx, { kind: 'unit', unit: unit.id }) ?? []).flatMap(
    ({ effect, source }) =>
      (source.kind === 'naturalWonder' ||
        (includeAuras && source.kind === 'greatPerson' && effect.scope === 'unitsInRange')) &&
      effect.kind === 'combat.strength' &&
      typeof effect.params.amount === 'number' &&
      effect.when.every(
        ({ kind, params }) =>
          kind === 'combat.ownTile' && params.in === state.map.tiles[unit.tile]?.relief,
      )
        ? [breakdownPart(source.id, effect.params.amount, 'add', source)]
        : [],
  );
}

export function allianceStrength(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  target: CivId,
) {
  const opponent = state.civs[target];
  if (!opponent?.alive || opponent.kind !== 'major' || !hostile(state, civ, target)) return [];
  return (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).flatMap(
    ({ effect, source }) =>
      source.kind === 'alliance' &&
      effect.kind === 'combat.strength' &&
      typeof effect.params.amount === 'number' &&
      effect.when.every(
        ({ kind, params }) =>
          kind === 'combat.opponentCommonEnemy' &&
          Array.isArray(params.allies) &&
          conditionEvaluators['combat.opponentCommonEnemy'](
            target,
            true,
            civ,
            params.allies.filter((ally): ally is CivId => typeof ally === 'number'),
            (a, b) => hostile(state, a, b),
          ),
      )
        ? [breakdownPart(source.id, effect.params.amount, 'add', source)]
        : [],
  );
}

export function difficultyStrength(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  opponent: CivId,
) {
  return (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).flatMap(
    ({ effect, source }) =>
      source.kind === 'difficulty' &&
      effect.kind === 'combat.strength' &&
      typeof effect.params.amount === 'number' &&
      effect.when.every(({ kind, params }) =>
        kind === 'owner.controller'
          ? conditionEvaluators['owner.controller'](params.is, state.civs[civ])
          : kind === 'combat.opponentOwner' &&
            conditionEvaluators['combat.opponentOwner'](params.is, state.civs[opponent]),
      )
        ? [breakdownPart('BD_DIFFICULTY_BARBARIANS', effect.params.amount, 'add', source)]
        : [],
  );
}

export function beliefStrength(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  opponentTile: number,
  role: 'attack' | 'defend',
) {
  const religion = Object.values(state.religion.religions).find(
    ({ founder }) => founder === unit.owner,
  );
  if (!religion) return [];
  return (ctx.providedEffects?.(state, ctx, { kind: 'unit', unit: unit.id }) ?? []).flatMap(
    ({ effect, source }) => {
      const { amount } = effect.params;
      if (
        source.kind !== 'belief' ||
        effect.kind !== 'combat.strength' ||
        typeof amount !== 'number'
      )
        return [];
      const matches = effect.when.every(({ kind, params }) => {
        if (kind === 'combat.role') return params.is === role;
        const tile = kind === 'tile.followsOwnReligion' ? unit.tile : opponentTile;
        const city = state.cities[state.map.tiles[tile]?.city ?? -1];
        if (!city) return false;
        const following = state.religion.cities[city.id]?.majority ?? null;
        if (kind === 'tile.followsOwnReligion' && params.owner === 'friendly') {
          const a = Math.min(unit.owner, city.owner);
          const b = Math.max(unit.owner, city.owner);
          return conditionEvaluators[kind](
            religion.id,
            following,
            city.owner,
            state.diplomacy.pairs[`${a}:${b}`]?.alliance ? [unit.owner, city.owner] : [unit.owner],
          );
        }
        if (kind === 'combat.targetFollowsOwnReligion' && params.owner === 'foreign')
          return conditionEvaluators[kind](religion.id, following, city.owner, unit.owner);
        return false;
      });
      return matches ? [breakdownPart(source.id, amount, 'add', source)] : [];
    },
  );
}

export function cityAttackStrength(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
) {
  return (ctx.providedEffects?.(state, ctx, { kind: 'unit', unit: unit.id }) ?? []).flatMap(
    ({ effect, source }) =>
      source.kind === 'dedication' &&
      effect.kind === 'combat.strength' &&
      typeof effect.params.amount === 'number' &&
      effect.when.every(
        ({ kind, params }) =>
          (kind === 'combat.role' && params.is === 'attack') ||
          (kind === 'combat.opponentKind' &&
            Array.isArray(params.in) &&
            params.in.includes('city')),
      )
        ? [breakdownPart(source.id, effect.params.amount, 'add', source)]
        : [],
  );
}

export function terrainDefense(
  state: Readonly<GameState>,
  rules: Ruleset,
  unit: Unit,
  add: (label: string, value: number) => void,
) {
  if (unit.embarked || unitSlot(rules, unit.type) !== 'military') return;
  const tile = state.map.tiles[unit.tile]!;
  naturalTerrainDefense(tile, add);
  const fort =
    (tile.improvement === 'imp.fort' && !tile.pillaged) ||
    effectAppliers['tile.fort'](state.wonders.built['won.alhambra']?.tile, unit.tile);
  if ((fort || unit.fortifyTurns >= 1) && canFortify(rules, unit))
    add('BD_COMBAT_FORTIFIED', number(rules, 'FORTIFY_BONUS', 4));
  if (fort) add('BD_COMBAT_FORT', number(rules, 'FORT_DEFENCE_BONUS', 4));
}

export function naturalTerrainDefense(
  tile: Pick<Tile, 'relief' | 'feature'>,
  add: (label: string, value: number) => void,
) {
  if (tile.relief === 'hills') add('BD_COMBAT_HILLS', 3);
  if (tile.feature === 'feat.woods' || tile.feature === 'feat.rainforest')
    add('BD_COMBAT_FEATURE', 3);
  if (tile.feature === 'feat.marsh' || tile.feature === 'feat.floodplains')
    add('BD_COMBAT_FEATURE', -2);
}

export function defenseBase(state: Readonly<GameState>, rules: Ruleset, unit: Unit) {
  if (!unit.embarked) return Number(rules.records[unit.type]?.cs ?? 0);
  const playerEra = (id: number) =>
    (state.tech.civs[id]?.known ?? []).reduce(
      (era, tech) =>
        Math.max(era, Number(rules.records[String(rules.records[tech]?.era)]?.eraIndex ?? 0)),
      0,
    );
  const era =
    state.civs[unit.owner]?.kind === 'major'
      ? playerEra(unit.owner)
      : Number(rules.records[state.eras.world]?.eraIndex ?? 0);
  if (era >= 5) return number(rules, 'EMBARKED_DEFENCE_MODERN', 60);
  if (era === 4) return number(rules, 'EMBARKED_DEFENCE_INDUSTRIAL', 50);
  if (era === 3) return number(rules, 'EMBARKED_DEFENCE_RENAISSANCE', 40);
  return number(rules, 'EMBARKED_DEFENCE_ANCIENT', 15);
}

export function unitDefender(
  state: Readonly<GameState>,
  rules: Ruleset,
  tile: number,
  attacker: CivId,
) {
  const enemies = Object.values(state.units).filter(
    (unit) => unit.tile === tile && unit.owner !== attacker,
  );
  return (
    enemies.find((unit) => unitSlot(rules, unit.type) === 'ship') ??
    enemies.find((unit) => {
      const slot = unitSlot(rules, unit.type);
      return slot === 'military' || (unit.embarked && slot !== 'trader');
    })
  );
}

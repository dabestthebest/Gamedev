import { roundHalfUp } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Combatant } from '#rules/combat/events.ts';
import { areaBuildingEffects } from '#rules/districts/buildings.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { City } from '#rules/state/types.ts';
import { availableCopies } from '#rules/tiles/resources.ts';
import { activeBuildings, activeDistricts } from './specialists.ts';

const count = (ctx: RulesContext<Ruleset>, key: string, fallback: number) =>
  ctx.rules.constants.CITY?.[key] ?? fallback;
const need = (ctx: RulesContext<Ruleset>, city: City) =>
  Math.max(0, Math.ceil(city.population / 2) - count(ctx, 'AMENITY_FREE', 1));
const isCaptured = (city: City) => city.acquired.how === 'captured';
const lastCombat = 'cities.ww_combat_turn';
const atWar = (state: Readonly<GameState>, a: number, b: number) =>
  state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`]?.status === 'war';

export function warWearinessAmenityLoss(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
) {
  let left = Math.floor(
    state.civs[city.owner]!.warWeariness / count(ctx, 'WAR_WEARINESS_PER_AMENITY', 50),
  );
  if (left <= 0) return 0;
  const cities = Object.values(state.cities)
    .filter(({ owner }) => owner === city.owner)
    .sort(
      (a, b) =>
        Number(isCaptured(b)) - Number(isCaptured(a)) || b.population - a.population || a.id - b.id,
    );
  const caps = cities.map(
    (candidate) =>
      need(ctx, candidate) *
      (isCaptured(candidate) ? count(ctx, 'WAR_WEARINESS_CAPTURED_CAP_MULT', 2) : 1),
  );
  let lost = 0;
  for (let pass = 0; left > 0 && caps.some((cap) => cap > pass); pass++) {
    for (const [index, candidate] of cities.entries()) {
      if (caps[index]! <= pass) continue;
      if (candidate.id === city.id) lost++;
      if (--left === 0) break;
    }
  }
  return lost;
}

function surplusBeforeLuxuries(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const effects = [
    ...activeBuildings(state, ctx.rules, city).flatMap(
      ({ id }) => (ctx.rules.records[id]?.effects ?? []) as Effect[],
    ),
    ...activeDistricts(state, ctx.rules, city).flatMap(
      ({ type }) => (ctx.rules.records[type]?.effects ?? []) as Effect[],
    ),
  ].filter(({ scope }) => scope === 'thisCity');
  effects.push(
    ...areaBuildingEffects(state, ctx.rules, city).map(({ effect }) => effect),
    ...(ctx.providedEffects?.(state, ctx, { kind: 'city', city: city.id }) ?? []).map(
      ({ effect }) => effect,
    ),
  );
  const flat = effects.reduce(
    (sum, effect) =>
      effect.kind === 'amenity.flat' &&
      !effect.when.length &&
      typeof effect.params.amount === 'number'
        ? sum + effect.params.amount
        : sum,
    0,
  );
  return flat - warWearinessAmenityLoss(state, ctx, city) - need(ctx, city);
}

function luxuryAllocation(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: number) {
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  const surplus = new Map(cities.map((city) => [city.id, surplusBeforeLuxuries(state, ctx, city)]));
  const recipients = new Map<string, number[]>();
  if (!ctx.rules.civs) return { surplus, recipients };
  const copies = availableCopies(state, ctx, civ);
  const reach =
    count(ctx, 'LUXURY_CITIES', 4) +
    (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).reduce(
      (sum, { effect }) =>
        effect.kind === 'luxury.reach' ? sum + Number(effect.params.amount) : sum,
      0,
    );
  const amount = count(ctx, 'LUXURY_AMENITY', 1);
  for (const id of ctx.rules.order.res ?? []) {
    if (ctx.rules.records[id]?.class !== 'luxury' || !copies[id as keyof typeof copies]) continue;
    cities.sort(
      (a, b) =>
        surplus.get(a.id)! - surplus.get(b.id)! || b.population - a.population || a.id - b.id,
    );
    const receiving = cities.slice(0, reach).map(({ id }) => id);
    recipients.set(id, receiving);
    for (const city of receiving) surplus.set(city, surplus.get(city)! + amount);
  }
  return { surplus, recipients };
}

export function luxuryRecipients(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: number,
) {
  return state.civs[civ]?.kind === 'major'
    ? luxuryAllocation(state, ctx, civ).recipients
    : new Map<string, number[]>();
}

export function amenitySurplus(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  if (state.civs[city.owner]?.kind !== 'major') return 0;
  if (!ctx.rules.civs) return surplusBeforeLuxuries(state, ctx, city);
  return luxuryAllocation(state, ctx, city.owner).surplus.get(city.id) ?? 0;
}

export function amenities(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, city: City) {
  const surplus = amenitySurplus(state, ctx, city);
  if (surplus >= 4) return { yield: 20, growth: 20, unrest: false };
  if (surplus >= 2) return { yield: 10, growth: 10, unrest: false };
  if (surplus >= 0) return { yield: 0, growth: 0, unrest: false };
  if (surplus >= -2) return { yield: -10, growth: -15, unrest: false };
  if (surplus >= -4) return { yield: -20, growth: -30, unrest: false };
  return { yield: -30, growth: 0, unrest: true };
}

export function applyCombatWeariness(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  attacker: Combatant,
  defender: Combatant,
) {
  const sides = [attacker, defender];
  if (
    sides.some(({ civ }) => !['major', 'cityState'].includes(state.civs[civ]?.kind ?? '')) ||
    !atWar(state, attacker.civ, defender.civ)
  )
    return;
  for (const side of sides) {
    const civ = state.civs[side.civ]!;
    if (civ.kind !== 'major') continue;
    const home =
      state.map.tiles[defender.tile]!.owner === civ.id &&
      !(side === attacker && defender.kind !== 'unit');
    const base = home ? count(ctx, 'WAR_WEARINESS_HOME', 2) : count(ctx, 'WAR_WEARINESS_ABROAD', 4);
    const death = side.kind === 'unit' && side.killed ? count(ctx, 'WAR_WEARINESS_DEATH', 6) : 0;
    const era = (state.tech.civs[civ.id]?.known ?? []).reduce((highest, id) => {
      const eraId = ctx.rules.records[id]?.era;
      const index = typeof eraId === 'string' && ctx.rules.records[eraId]?.eraIndex;
      return typeof index === 'number' ? Math.max(highest, index) : highest;
    }, 0);
    civ.warWeariness += roundHalfUp(
      (base + death) * ([100, 140, 175, 210, 250, 250][era] ?? 250),
      100,
    );
    (state.stats[civ.id] ??= {})[lastCombat] = state.meta.turn;
  }
}

export function settleWeariness(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const civ of state.civs) {
    if (!civ.alive || civ.kind !== 'major') continue;
    const war = state.civs.some(
      (other) =>
        other.alive &&
        ['major', 'cityState'].includes(other.kind) &&
        atWar(state, civ.id, other.id),
    );
    if (war && state.stats[civ.id]?.[lastCombat] === state.meta.turn) continue;
    civ.warWeariness = Math.max(
      0,
      civ.warWeariness -
        (war
          ? count(ctx, 'WAR_WEARINESS_DECAY_WAR', 6)
          : count(ctx, 'WAR_WEARINESS_DECAY_PEACE', 25)),
    );
  }
}

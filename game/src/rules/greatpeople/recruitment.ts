import { pick } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameEvent, GameState } from '#rules/_generated/registry.ts';
import { cityGreatPersonPoints } from '#rules/cities/gpp.ts';
import { spawn } from '#rules/cities/production.ts';
import { greatWorkSlotFor } from '#rules/culture/greatWorks.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { Effect } from '#rules/effects/types.ts';
import { addFaith, addGold } from '#rules/engine/treasury.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { isCoastal } from '#rules/map/selectors.ts';
import { openSlots } from '#rules/religion/prophets.ts';
import type { CivId, GreatPersonClassId, GreatPersonId, UnitTypeId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { createUnit } from '#rules/units/placement.ts';
import { classes, greatPersonCost, offer, prophet, recomputeOffers } from './offers.ts';
import { canStillGetProphet } from './selectors.ts';

type Method = Extract<GameEvent, { type: 'GreatPersonRecruited' }>['method'];
type Currency = 'gold' | 'faith';

export const major = (state: Readonly<GameState>, civ: CivId) =>
  state.civs[civ]?.alive && state.civs[civ]?.kind === 'major';
export const points = (state: Readonly<GameState>, civ: CivId, cls: GreatPersonClassId) =>
  state.greatPeople.points[civ]?.[cls] ?? 0;
const personClass = (rules: Ruleset, person: GreatPersonId) =>
  rules.records[person]?.class as GreatPersonClassId | undefined;
const cost10 = (state: Readonly<GameState>, rules: Ruleset, person: GreatPersonId) =>
  (greatPersonCost(state, rules, person) ?? Infinity) * 10;
const passed = (state: Readonly<GameState>, civ: CivId, person: GreatPersonId) =>
  state.greatPeople.passed[civ]?.includes(person) ?? false;
const offered = (state: Readonly<GameState>, cls: GreatPersonClassId, person: GreatPersonId) =>
  state.greatPeople.offers[cls]?.includes(person) ?? false;
const affords = (
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  cls: GreatPersonClassId,
  person: GreatPersonId,
) => points(state, civ, cls) >= cost10(state, rules, person);
const refuse = (reason: string, params: Record<string, number> = {}) => ({
  ok: false as const,
  reason,
  params,
});
const allowed = { ok: true as const };
const scope = (civ: CivId, global = false) => ({ civs: [civ], tiles: [], global });

export const eligible = canStillGetProphet;

const allOffers = (state: Readonly<GameState>, rules: Ruleset) =>
  classes(rules).flatMap((cls) =>
    (state.greatPeople.offers[cls] ?? []).map((person) => ({ cls, person })),
  );

export function available(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  return allOffers(state, rules)
    .filter(
      ({ cls, person }) =>
        cls !== prophet && !passed(state, civ, person) && affords(state, rules, civ, cls, person),
    )
    .map(({ person }) => person);
}

export function notifyAvailable(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  previous?: ReadonlyMap<CivId, GreatPersonId[]>,
) {
  for (const { id: civ } of state.civs) {
    if (!major(state, civ)) continue;
    for (const person of available(state, ctx.rules, civ))
      if (!previous?.get(civ)?.includes(person))
        ctx.emit({ type: 'GreatPersonAvailable', civ, person }, scope(civ));
  }
}

const beforeAvailable = (state: Readonly<GameState>, rules: Ruleset) =>
  new Map(state.civs.map(({ id }) => [id, available(state, rules, id)]));

function meetsSite(state: Readonly<GameState>, rules: Ruleset, city: City, person: GreatPersonId) {
  const site = rules.records[person]?.site as { kind: string; district: string | null } | undefined;
  const active = activeDistricts(state, rules, city.id);
  const has = (district: string) =>
    active.some(({ type }) => baseDistrictType(rules, type) === district);
  switch (site?.kind) {
    case 'ownCity':
      return !site.district || has(site.district);
    case 'coastalCity':
      return has('dist.harbor') || isCoastal(state, city.tile);
    case 'wonderSite':
      return Object.values(state.wonders.sites).some((site) => site.city === city.id);
    case 'greatWorkSlot':
      return greatWorkSlotFor(state, rules, city.id) !== null;
    default:
      return true;
  }
}

function spawnPerson(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  cls: GreatPersonClassId,
  person: GreatPersonId,
) {
  const type = ctx.rules.records[cls]?.unitType as UnitTypeId | undefined;
  if (!type) return null;
  const cities = Object.values(state.cities)
    .filter(({ owner }) => owner === civ)
    .map((city) => ({ city, points: cityGreatPersonPoints(state, ctx, city)[cls]?.total ?? 0 }))
    .sort((a, b) => b.points - a.points || a.city.id - b.city.id);
  const preferred = cities.findIndex(({ city }) => meetsSite(state, ctx.rules, city, person));
  if (preferred > 0) cities.unshift(cities.splice(preferred, 1)[0]!);
  for (const { city } of cities) {
    const tile = spawn(state, ctx.rules, city, type);
    if (tile === undefined) continue;
    const id = createUnit(state, ctx, {
      owner: civ,
      type,
      tile,
      cause: 'greatPerson',
      charges: 0,
      movesBonus: 0,
      xpBonusPct: 0,
      homeCity: null,
    });
    if (id === null) continue;
    const unit = state.units[id]!;
    unit.moves = unit.maxMoves;
    state.greatPeople.units[unit.id] = { person };
    state.greatPeople.claimed[person]!.city = city.id;
    return unit.id;
  }
  return null;
}

export function recruit(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  person: GreatPersonId,
  method: Method,
  round = false,
) {
  const { rules } = ctx;
  const cls = personClass(rules, person)!;
  const gp = state.greatPeople;
  const before = round ? undefined : beforeAvailable(state, rules);
  if (method !== 'free')
    (gp.points[civ] ??= {})[cls] = points(state, civ, cls) - cost10(state, rules, person);
  gp.claimed[person] = { civ, turn: state.meta.turn, city: null };
  gp.recruited[civ] = (gp.recruited[civ] ?? 0) + 1;
  if (cls === prophet) gp.prophetsClaimed++;
  const announce = recomputeOffers(state, ctx, true, false);
  const unit = cls === prophet ? null : spawnPerson(state, ctx, civ, cls, person);
  ctx.emit({ type: 'GreatPersonRecruited', civ, person, method, unit }, scope(civ, true));
  announce();
  if (before) notifyAvailable(state, ctx, before);
  if (cls !== prophet || openSlots(state, rules) !== 1) return;
  const reserved = state.civs.find(
    ({ id }) =>
      eligible(state, rules, id) &&
      ctx
        .providedEffects?.(state, ctx, { kind: 'civ', civ: id })
        .some(
          ({ effect }) =>
            effect.kind === 'greatPerson.reserveLastProphet' &&
            effect.scope === 'civ' &&
            effect.when.length === 0 &&
            effectAppliers['greatPerson.reserveLastProphet'](),
        ),
  );
  if (reserved) recruit(state, ctx, reserved.id, offer(state, rules, prophet)[0]!, 'free', round);
}

export function settleAutoRecruit(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const cls of classes(ctx.rules)) {
    if (cls === prophet) continue;
    const recruited = new Set<CivId>();
    for (;;) {
      const rivals = state.civs.flatMap(({ id }) => {
        if (!major(state, id) || recruited.has(id)) return [];
        const person = state.greatPeople.offers[cls]?.find(
          (person) =>
            state.greatPeople.autoEligible[id]?.includes(person) &&
            affords(state, ctx.rules, id, cls, person),
        );
        return person ? [{ id, person, points: points(state, id, cls) }] : [];
      });
      const winner = priorityWinner(state, rivals);
      if (!winner) break;
      recruit(state, ctx, winner.id, winner.person, 'points', true);
      recruited.add(winner.id);
    }
  }
  for (const { id } of state.civs)
    if (state.greatPeople.autoEligible[id]) state.greatPeople.autoEligible[id] = [];
}

export function priorityWinner<T extends { id: CivId; points: number }>(
  state: GameState,
  rivals: T[],
) {
  rivals.sort((a, b) => b.points - a.points || a.id - b.id);
  const tied = rivals.filter(({ points }) => points === rivals[0]?.points);
  return tied.length > 1 ? pick(state.meta.rng.greatPeople, tied) : tied[0];
}

function nonProphet(state: Readonly<GameState>, rules: Ruleset, civ: CivId, person: GreatPersonId) {
  const cls = personClass(rules, person);
  if (!cls || !major(state, civ) || !offered(state, cls, person))
    return refuse('ERR_GP_NOT_OFFERED');
  if (cls === prophet) return refuse('ERR_GP_PROPHET');
  return { ok: true as const, cls };
}

export const recruitGreatPerson: CommandHandler<CommandOf<'RecruitGreatPerson'>, Ruleset> = {
  validate(state, { civ, person }, { rules }) {
    const result = nonProphet(state, rules, civ, person);
    if (!result.ok) return result;
    const { cls } = result;
    if (!affords(state, rules, civ, cls, person)) return refuse('ERR_GP_POINTS');
    const rival = state.civs.find(
      ({ id }) =>
        id !== civ &&
        major(state, id) &&
        !passed(state, id, person) &&
        points(state, id, cls) > points(state, civ, cls),
    );
    return rival ? refuse('ERR_GP_RIVAL_PRIORITY', { rival: rival.id }) : allowed;
  },
  apply: (state, { civ, person }, ctx) => recruit(state, ctx, civ, person, 'points'),
  legal: (state, civ, { rules }) =>
    allOffers(state, rules).map(({ person }) => ({ type: 'RecruitGreatPerson', civ, person })),
};

export const passGreatPerson: CommandHandler<CommandOf<'PassGreatPerson'>, Ruleset> = {
  validate(state, { civ, person }, { rules }) {
    const result = nonProphet(state, rules, civ, person);
    if (!result.ok) return result;
    return passed(state, civ, person) ? refuse('ERR_GP_ALREADY_PASSED') : allowed;
  },
  apply(state, { civ, person }, ctx) {
    (state.greatPeople.passed[civ] ??= []).push(person);
    ctx.emit({ type: 'GreatPersonPassed', civ, person }, scope(civ));
  },
  legal: (state, civ, { rules }) =>
    allOffers(state, rules).map(({ person }) => ({ type: 'PassGreatPerson', civ, person })),
};

export function patronagePrice(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  person: GreatPersonId,
  currency: Currency,
) {
  const cls = personClass(ctx.rules, person)!;
  const missing = Math.max(
    1,
    Math.ceil((cost10(state, ctx.rules, person) - points(state, civ, cls)) / 10),
  );
  const gp = ctx.rules.constants.GP!;
  const base =
    currency === 'gold'
      ? gp.PATRONAGE_GOLD_BASE! + gp.PATRONAGE_GOLD_PER_POINT! * missing
      : gp.PATRONAGE_FAITH_BASE! + gp.PATRONAGE_FAITH_PER_POINT! * missing;
  const effects: Effect[] = [
    ...(ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).map(({ effect }) => effect),
    ...Object.entries(state.wonders.built).flatMap(([id, built]) =>
      built.civ === civ ? ((ctx.rules.records[id]?.effects ?? []) as Effect[]) : [],
    ),
  ];
  const pct = effects.reduce(
    (sum, { kind, scope, params, when }) =>
      kind === 'cost.pct' &&
      scope === 'civ' &&
      params.class === 'patronage' &&
      params.currency === currency &&
      typeof params.pct === 'number' &&
      when.length === 0
        ? sum + params.pct
        : sum,
    0,
  );
  return { missing, total: Math.max(1, Math.floor((base * (100 + pct)) / 100)) * 10 };
}

export const patronizeGreatPerson: CommandHandler<CommandOf<'PatronizeGreatPerson'>, Ruleset> = {
  validate(state, { civ, person, currency }, ctx) {
    const { rules } = ctx;
    const cls = personClass(rules, person);
    if (!cls || !offered(state, cls, person)) return refuse('ERR_GP_NOT_OFFERED');
    if (cls === prophet && !eligible(state, rules, civ)) return refuse('ERR_GP_PROPHET_INELIGIBLE');
    if (cls !== prophet && !major(state, civ)) return refuse('ERR_GP_CLASS_CLOSED');
    if (affords(state, rules, civ, cls, person)) return refuse('ERR_GP_AFFORDABLE');
    const rival = state.civs.find(
      ({ id }) =>
        id !== civ &&
        major(state, id) &&
        (cls === prophet ? eligible(state, rules, id) : !passed(state, id, person)) &&
        affords(state, rules, id, cls, person),
    );
    if (rival) return refuse('ERR_GP_RIVAL_PRIORITY', { rival: rival.id });
    const { total } = patronagePrice(state, ctx, civ, person, currency);
    return state.civs[civ]![currency] >= total ? allowed : refuse('ERR_GP_PRICE');
  },
  apply(state, { civ, person, currency }, ctx) {
    const cls = personClass(ctx.rules, person)!;
    const { missing, total } = patronagePrice(state, ctx, civ, person, currency);
    (currency === 'gold' ? addGold : addFaith)(state, ctx, civ, -total, 'greatPersonPatronage');
    (state.greatPeople.points[civ] ??= {})[cls] = points(state, civ, cls) + missing * 10;
    recruit(state, ctx, civ, person, currency);
  },
  legal: (state, civ, { rules }) =>
    allOffers(state, rules).flatMap(({ person }) =>
      (['gold', 'faith'] as const).map((currency) => ({
        type: 'PatronizeGreatPerson',
        civ,
        person,
        currency,
      })),
    ),
};

export function grantPerson(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  requested: string,
) {
  const gp = state.greatPeople;
  const candidates = classes(ctx.rules).filter((cls) => cls !== prophet && gp.offers[cls]?.length);
  const cls =
    candidates.find((cls) => cls === requested) ??
    candidates.sort((a, b) => points(state, civ, b) - points(state, civ, a))[0];
  if (cls) recruit(state, ctx, civ, gp.offers[cls]![0]!, 'free');
  else
    addFaith(
      state,
      ctx,
      civ,
      ctx.rules.constants.GP!.GP_BASE_COST_MODERN! * 10,
      'greatPersonFallback',
    );
}

import { isReservedReligionName } from '#data/religionNames.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { activeBuildings } from '#rules/cities/specialists.ts';
import { baseDistrictType } from '#rules/districts/selectors.ts';
import { addFaith } from '#rules/engine/treasury.ts';
import type { CommandHandler, Validation } from '#rules/engine/types.ts';
import type { BeliefId, CivId, ReligionId } from '#rules/state/ids.ts';
import { createCityReligion, majority, recomputeFollowers } from './followers.ts';

const refuse = (reason: string): Validation => ({ ok: false, reason, params: {} });
export const foundedReligion = (state: Readonly<GameState>, civ: CivId) =>
  Object.values(state.religion.religions).find(({ founder }) => founder === civ);

export function stateReligion(state: Readonly<GameState>, civ: CivId) {
  const seat = state.civs[civ];
  if (seat?.kind !== 'major') return null;
  return foundedReligion(state, civ)?.id ?? majority(state, seat.capital ?? -1);
}

export function holyCityCandidates(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  const holy = new Set(Object.values(state.religion.religions).map(({ holyCity }) => holyCity));
  const eligible = new Set(
    Object.values(state.districts.byTile)
      .filter(
        ({ complete, type }) => complete && baseDistrictType(rules, type) === 'dist.holy_site',
      )
      .map(({ city }) => city),
  );
  const stonehenge = state.wonders.built['won.stonehenge'];
  if (stonehenge) eligible.add(stonehenge.city);
  return [...eligible]
    .filter((id) => state.cities[id]?.owner === civ && !holy.has(id))
    .sort((a, b) => a - b);
}

export const canFoundReligion = (state: Readonly<GameState>, rules: Ruleset, civ: CivId) =>
  state.religion.foundable.includes(civ) && holyCityCandidates(state, rules, civ).length > 0;

type BeliefPair = ['founder', 'follower'] | ['worship', 'enhancer'];
const foundClasses: BeliefPair = ['founder', 'follower'];
const enhanceClasses: BeliefPair = ['worship', 'enhancer'];
const deferredBeliefs: Partial<Record<BeliefId, string>> = {
  'bel.defender_of_the_faith': 'deferred-to-WP-133',
  'bel.crusade': 'deferred-to-WP-133',
};
const taken = (state: Readonly<GameState>) =>
  new Set(Object.values(state.religion.religions).flatMap(({ beliefs }) => beliefs));

function beliefsAvailable(state: Readonly<GameState>, rules: Ruleset, classes: BeliefPair) {
  const occupied = taken(state);
  const beliefs = (rules.order.bel ?? []) as BeliefId[];
  const forClass = (cls: string) =>
    beliefs.filter(
      (id) => rules.records[id]?.class === cls && !occupied.has(id) && !deferredBeliefs[id],
    );
  return forClass(classes[0]).flatMap((a) => forClass(classes[1]).map((b) => [a, b]));
}

function validateBeliefs(
  state: Readonly<GameState>,
  rules: Ruleset,
  beliefs: readonly BeliefId[],
  classes: BeliefPair,
): Validation {
  if (
    beliefs.length !== 2 ||
    classes.some((cls) => !beliefs.some((id) => rules.records[id]?.class === cls))
  )
    return refuse('ERR_REL_BELIEF_CLASS');
  const occupied = taken(state);
  if (beliefs.some((id) => occupied.has(id))) return refuse('ERR_REL_BELIEF_TAKEN');
  const owners = beliefs.flatMap((id) => deferredBeliefs[id] ?? []);
  return owners.length
    ? { ok: false, reason: 'ERR_REL_BELIEF_DEFERRED', params: { owners: owners.join(', ') } }
    : { ok: true };
}

const normalizeBeliefs = (rules: Ruleset, beliefs: BeliefId[], classes: BeliefPair) =>
  classes.map((cls) => beliefs.find((id) => rules.records[id]?.class === cls)!);

const religionIds = (rules: Ruleset) => (rules.order.religion ?? []) as ReligionId[];
const availableReligions = (state: Readonly<GameState>, rules: Ruleset) =>
  religionIds(rules).filter((id) => !state.religion.religions[id]);

function validName(state: Readonly<GameState>, rules: Ruleset, name: string | null) {
  if (name === null) return true;
  const trimmed = name.trim();
  const normalized = trimmed.toLowerCase();
  return (
    trimmed.length > 0 &&
    trimmed.length <= rules.constants.REL!.RELIGION_NAME_MAX! &&
    !isReservedReligionName(trimmed) &&
    !Object.values(state.religion.religions).some(
      ({ customName }) => customName?.toLowerCase() === normalized,
    )
  );
}

export const foundReligion: CommandHandler<CommandOf<'FoundReligion'>, Ruleset> = {
  validate(state, { civ, religion, name, holyCity, beliefs }, { rules }) {
    if (!state.religion.foundable.includes(civ)) return refuse('ERR_REL_NOT_FOUNDABLE');
    if (!availableReligions(state, rules).includes(religion))
      return refuse('ERR_REL_RELIGION_TAKEN');
    if (!validName(state, rules, name)) return refuse('ERR_REL_NAME_INVALID');
    if (!holyCityCandidates(state, rules, civ).includes(holyCity))
      return refuse('ERR_REL_HOLY_CITY_INVALID');
    return validateBeliefs(state, rules, beliefs, foundClasses);
  },
  apply(state, { civ, religion, name, holyCity, beliefs }, ctx) {
    state.religion.foundable = state.religion.foundable.filter((id) => id !== civ);
    const chosen = normalizeBeliefs(ctx.rules, beliefs, foundClasses);
    state.religion.religions[religion] = {
      id: religion,
      customName: name?.trim() ?? null,
      founder: civ,
      holyCity,
      beliefs: chosen,
      enhanced: false,
      founded: state.meta.turn,
    };
    const record = createCityReligion(state, ctx, holyCity);
    const total = Object.values(record.pressure).reduce((sum, amount) => sum + amount, 0);
    record.pressure[religion] = total * ctx.rules.constants.REL!.FOUNDING_PRESSURE_MULT!;
    recomputeFollowers(state, ctx, holyCity, 'founding');
    ctx.emit(
      { type: 'ReligionFounded', civ, religion, holyCity, beliefs: chosen },
      { tiles: [state.cities[holyCity]!.tile], civs: [civ], global: true },
    );
  },
  legal(state, civ, { rules }) {
    if (!state.religion.foundable.includes(civ)) return [];
    const pairs = beliefsAvailable(state, rules, foundClasses);
    const cities = holyCityCandidates(state, rules, civ);
    return availableReligions(state, rules).flatMap((religion) =>
      cities.flatMap((holyCity) =>
        pairs.map((beliefs) => ({
          type: 'FoundReligion',
          civ,
          religion,
          holyCity,
          name: null,
          beliefs,
        })),
      ),
    );
  },
};

function enhancementEligibility(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
): Validation {
  const religion = foundedReligion(state, civ);
  if (!religion) return refuse('ERR_REL_NOT_FOUNDER');
  if (religion.enhanced) return refuse('ERR_REL_ALREADY_ENHANCED');
  if (
    !Object.values(state.cities).some(
      (city) =>
        city.owner === civ &&
        activeBuildings(state, rules, city).some(({ id }) => id === 'bld.temple'),
    )
  )
    return refuse('ERR_REL_NO_TEMPLE');
  if (state.civs[civ]!.faith < rules.constants.REL!.ENHANCE_COST!)
    return refuse('ERR_REL_NOT_ENOUGH_FAITH');
  return { ok: true };
}

export const enhanceReligion: CommandHandler<CommandOf<'EnhanceReligion'>, Ruleset> = {
  validate(state, { civ, beliefs }, { rules }) {
    const eligible = enhancementEligibility(state, rules, civ);
    return eligible.ok ? validateBeliefs(state, rules, beliefs, enhanceClasses) : eligible;
  },
  apply(state, { civ, beliefs }, ctx) {
    const religion = foundedReligion(state, civ)!;
    addFaith(state, ctx, civ, -ctx.rules.constants.REL!.ENHANCE_COST!, 'enhanceReligion');
    const chosen = normalizeBeliefs(ctx.rules, beliefs, enhanceClasses);
    religion.beliefs.push(...chosen);
    religion.enhanced = true;
    ctx.emit(
      { type: 'ReligionEnhanced', civ, religion: religion.id, beliefs: chosen },
      { tiles: [], civs: [civ], global: true },
    );
  },
  legal(state, civ, { rules }) {
    return enhancementEligibility(state, rules, civ).ok
      ? beliefsAvailable(state, rules, enhanceClasses).map((beliefs) => ({
          type: 'EnhanceReligion',
          civ,
          beliefs,
        }))
      : [];
  },
};

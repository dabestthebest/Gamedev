import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { eraIndex } from '#rules/eras/ages.ts';
import { maxReligions, prophetCost } from '#rules/religion/prophets.ts';
import type { CivId, GreatPersonClassId, GreatPersonId } from '#rules/state/ids.ts';

export const prophet = 'gp.great_prophet';
export const classes = (rules: Ruleset) => (rules.order.gp ?? []) as GreatPersonClassId[];
export const hasClaimedProphet = (state: Readonly<GameState>, rules: Ruleset, civ: CivId) =>
  Object.entries(state.greatPeople.claimed).some(
    ([id, claim]) => claim.civ === civ && rules.records[id]?.class === prophet,
  );

export function offer(state: Readonly<GameState>, rules: Ruleset, cls: GreatPersonClassId) {
  const eligible = ((rules.order.person ?? []) as GreatPersonId[]).filter(
    (id) => rules.records[id]?.class === cls && !state.greatPeople.claimed[id],
  );
  if (cls === prophet) {
    return state.greatPeople.prophetsClaimed < Math.min(maxReligions(state, rules), 4) &&
      eraIndex(rules, state.eras.world) <= rules.constants.GP!.PROPHET_LAST_WORLD_ERA!
      ? eligible.slice(0, 1)
      : [];
  }
  const era = rules.records[eligible[0] ?? '']?.era;
  return eligible.filter((id) => rules.records[id]?.era === era);
}

export function recomputeOffers(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  notify = true,
  emit = true,
) {
  const { greatPeople: gp } = state;
  const changed: { cls: GreatPersonClassId; people: GreatPersonId[] }[] = [];
  for (const cls of classes(ctx.rules)) {
    const people = offer(state, ctx.rules, cls);
    const previous = gp.offers[cls];
    gp.offers[cls] = people;
    if (
      !notify ||
      previous === undefined ||
      (previous.length === people.length && previous.every((id, i) => id === people[i]))
    )
      continue;
    for (const [civ, passed] of Object.entries(gp.passed))
      gp.passed[Number(civ)] = passed.filter((id) => ctx.rules.records[id]?.class !== cls);
    changed.push({ cls, people });
  }
  const announce = () => {
    for (const { cls, people } of changed)
      ctx.emit({ type: 'GreatPersonOffered', cls, people }, { civs: [], tiles: [], global: true });
  };
  if (emit) announce();
  return announce;
}

export function pointsBecomeFaith(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  cls: GreatPersonClassId,
) {
  return (
    (state.greatPeople.offers[cls] ?? offer(state, rules, cls)).length === 0 ||
    (cls === prophet && hasClaimedProphet(state, rules, civ))
  );
}

export function pointsFaithAmount(rules: Ruleset, amount: number) {
  return Math.floor((amount * rules.constants.GP!.GP_FAITH_PER_POINT_PCT!) / 100);
}

export function greatPersonCost(state: Readonly<GameState>, rules: Ruleset, person: GreatPersonId) {
  return greatPersonCostDetails(state, rules, person)?.total;
}

export function greatPersonCostDetails(
  state: Readonly<GameState>,
  rules: Ruleset,
  person: GreatPersonId,
) {
  const row = rules.records[person];
  if (row?.class === prophet) {
    const base = prophetCost(state, rules);
    return { base, era: null, ahead: 0, total: base };
  }
  if (typeof row?.era !== 'string') return undefined;
  const gp = rules.constants.GP!;
  const base = gp[`GP_BASE_COST_${row.era.slice(4).toUpperCase()}`];
  const delta = Math.max(
    0,
    eraIndex(rules, row.era) -
      Math.max(eraIndex(rules, state.eras.world), gp.GP_ERA_AHEAD_MIN_WORLD_ERA!),
  );
  if (base === undefined) return undefined;
  const total = Math.floor((base * gp[`GP_ERA_AHEAD_PCT_${delta}`]!) / 100);
  return { base, era: row.era, ahead: delta, total };
}

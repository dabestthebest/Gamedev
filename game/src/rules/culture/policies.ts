import { POW15_X1000 } from '#core/_generated/tables.ts';
import { roundHalfUp } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { CommandHandler, RulesContext, Validation } from '#rules/engine/types.ts';
import type { CivId, PolicyId, PolicyTreeId } from '#rules/state/ids.ts';
import { techRow } from '#rules/tech/selectors.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import { deferredOwners } from './availability.ts';
import { cultureOf } from './grants.ts';

type PolicyEffects = { effects: Effect[]; grants: Effect[] };
type Policy = { id: PolicyId; tree: PolicyTreeId; requires: PolicyId[] } & PolicyEffects;
type Tree = { id: PolicyTreeId; era: number; policies: PolicyId[]; finisher: PolicyEffects };
export const policyRow = (rules: Ruleset, id: PolicyId) =>
  id.startsWith('pol.') ? (rules.records[id] as Policy | undefined) : undefined;
export const treeRow = (rules: Ruleset, id: PolicyTreeId) => rules.records[id] as Tree | undefined;
const scope = (civ: CivId) => ({ civs: [civ], tiles: [], global: false });

export function cultureAudience(state: Readonly<GameState>, civ: CivId) {
  return {
    ...scope(civ),
    civs: [
      civ,
      ...state.civs
        .filter(
          ({ id, kind }) =>
            kind === 'major' &&
            id !== civ &&
            state.diplomacy.pairs[`${Math.min(civ, id)}:${Math.max(civ, id)}`]?.met != null,
        )
        .map(({ id }) => id),
    ],
  };
}

function empireSize(state: Readonly<GameState>, civ: CivId) {
  return Object.values(state.cities).filter(({ owner }) => owner === civ).length;
}

export function civEraIndex(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  return (state.tech.civs[civ]?.known ?? []).reduce((highest, tech) => {
    const era = techRow(rules, tech)?.era;
    return Math.max(highest, era ? Number(rules.records[era]?.eraIndex ?? 0) : 0);
  }, 0);
}

function civEffects(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  return collectEffects(
    state,
    ctx,
    { kind: 'civ', civ },
    {
      content: () => [],
      providers: ctx.providedEffects ? [ctx.providedEffects] : [],
      testCondition: () => false,
    },
  ).filter(({ effect }) => effect.scope === 'civ');
}

export function policyCost(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  cityCount = empireSize(state, civ),
) {
  const constants = ctx.rules.constants.POL;
  const base = (constants?.POLICY_BASE_COST ?? 20) * 10;
  const mult = constants?.POLICY_COST_MULT ?? 11;
  const round = (constants?.POLICY_COST_ROUND ?? 5) * 10;
  const k = state.culture.civs[civ]?.policies.length ?? 0;
  const adopted = mult * POW15_X1000[k]!;
  const n = Math.max(1, cityCount);
  const parts = [
    breakdownPart('BD_POL_BASE', base, 'base'),
    { ...breakdownPart('BD_POL_ADOPTED', Math.floor(adopted / 100)), params: { k } },
  ];
  const cityPart = (m: number) =>
    Math.floor(((base + Math.floor(adopted / 100)) * Math.max(0, m) * (n - 1)) / 1000);
  let m = constants?.POLICY_CITY_PERMILLE ?? 50;
  parts.push({ ...breakdownPart('BD_POL_CITIES', cityPart(m)), params: { m, n } });
  for (const { effect, source } of civEffects(state, ctx, civ)) {
    if (effect.kind !== 'policy.cityPermille' || typeof effect.params.permille !== 'number')
      continue;
    const before = cityPart(m);
    m += effectAppliers['policy.cityPermille']({ permille: effect.params.permille });
    parts.push({
      ...breakdownPart('BD_POL_CITIES', cityPart(m) - before, 'add', source),
      params: { m, n },
    });
  }
  const total =
    round *
    roundHalfUp((base * 1000 + adopted * 10) * (1000 + Math.max(0, m) * (n - 1)), round * 1000000);
  parts.push(
    breakdownPart('BD_POL_ROUNDING', total - parts.reduce((sum, part) => sum + part.value, 0)),
  );
  return breakdown('T10', parts);
}

export function eligibility(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  id: PolicyId,
  era: number,
): Validation {
  const policy = policyRow(rules, id);
  if (!policy) return { ok: false, reason: 'ERR_POL_UNKNOWN', params: { policy: id } };
  const adopted = state.culture.civs[civ]?.policies ?? [];
  if (adopted.includes(id)) return { ok: false, reason: 'ERR_POL_ADOPTED', params: { policy: id } };
  const tree = treeRow(rules, policy.tree)!;
  if (tree.era > era)
    return { ok: false, reason: 'ERR_POL_TREE_LOCKED', params: { era: tree.era } };
  const missing =
    tree.policies.find(
      (required) => policy.requires.includes(required) && !adopted.includes(required),
    ) ?? policy.requires.find((required) => !adopted.includes(required));
  if (missing) return { ok: false, reason: 'ERR_POL_REQUIRES', params: { policy: missing } };
  const owners = policyDeferredOwners(state, rules, civ, id);
  if (owners.length)
    return { ok: false, reason: 'ERR_POL_DEFERRED', params: { owners: owners.join(', ') } };
  return { ok: true };
}

export function policyDeferredOwners(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  id: string,
) {
  const policy = policyRow(rules, id as PolicyId);
  if (!policy) return [];
  const tree = treeRow(rules, policy.tree)!;
  const adopted = state.culture.civs[civ]?.policies ?? [];
  const finisher =
    !state.culture.civs[civ]?.treesCompleted.includes(tree.id) &&
    tree.policies.every((entry) => entry === id || adopted.includes(entry))
      ? tree.finisher
      : undefined;
  return deferredOwners(
    [...policy.effects, ...(finisher?.effects ?? [])],
    [...policy.grants, ...(finisher?.grants ?? [])],
  );
}

export function canAdopt(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  era = civEraIndex(state, ctx.rules, civ),
  cityCount = empireSize(state, civ),
) {
  const seat = state.civs[civ];
  const ids = (ctx.rules.order.pol ?? []) as readonly PolicyId[];
  if (!seat?.alive || seat.kind !== 'major' || !ids.length) return false;
  const pool = state.culture.civs[civ];
  if (
    !(pool?.freePolicies ?? 0) &&
    (pool?.culture ?? 0) < policyCost(state, ctx, civ, cityCount).total
  )
    return false;
  return ids.some((id) => eligibility(state, ctx.rules, civ, id, era).ok);
}

export function validatePolicy(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  policy: PolicyId,
): Validation {
  if (!state.civs[civ]?.alive || state.civs[civ]?.kind !== 'major')
    return { ok: false, reason: 'ERR_POL_UNKNOWN', params: { policy } };
  const allowed = eligibility(state, ctx.rules, civ, policy, civEraIndex(state, ctx.rules, civ));
  if (!allowed.ok) return allowed;
  const pool = state.culture.civs[civ];
  if (pool?.freePolicies) return { ok: true };
  const cost = policyCost(state, ctx, civ).total;
  const culture = pool?.culture ?? 0;
  return culture >= cost
    ? { ok: true }
    : { ok: false, reason: 'ERR_POL_CULTURE', params: { cost, culture } };
}

export const adoptPolicy: CommandHandler<
  { type: 'AdoptPolicy'; civ: CivId; policy: PolicyId },
  Ruleset
> = {
  validate(state, { civ, policy }, ctx) {
    return validatePolicy(state, ctx, civ, policy);
  },
  apply(state, { civ, policy: id }, ctx) {
    const pool = cultureOf(state, civ);
    const policy = policyRow(ctx.rules, id)!;
    const tree = treeRow(ctx.rules, policy.tree)!;
    const free = pool.freePolicies > 0;
    if (free) pool.freePolicies--;
    else pool.culture -= policyCost(state, ctx, civ).total;
    pool.policies.push(id);
    ctx.emit({ type: 'PolicyAdopted', civ, policy: id, free }, scope(civ));
    const grant = (kind: 'policy' | 'policyTree', sourceId: string, effects: Effect[]) => {
      for (const effect of effects)
        ctx.emit(
          {
            type: 'EffectGranted',
            target: { kind: 'civ', civ },
            effect,
            source: { kind, id: sourceId, civ, city: null },
          },
          scope(civ),
        );
    };
    grant('policy', id, policy.grants);
    if (
      !pool.treesCompleted.includes(tree.id) &&
      tree.policies.every((entry) => pool.policies.includes(entry))
    ) {
      pool.treesCompleted.push(tree.id);
      ctx.emit({ type: 'PolicyTreeCompleted', civ, tree: tree.id }, cultureAudience(state, civ));
      grant('policyTree', tree.id, tree.finisher.grants);
    }
  },
  legal(state, civ, ctx) {
    if (!canAdopt(state, ctx, civ)) return [];
    const era = civEraIndex(state, ctx.rules, civ);
    return ((ctx.rules.order.pol ?? []) as readonly PolicyId[])
      .filter((policy) => eligibility(state, ctx.rules, civ, policy, era).ok)
      .map((policy) => ({ type: 'AdoptPolicy', civ, policy }));
  },
};

export function announcePolicy(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  before: boolean,
) {
  if (!before && canAdopt(state, ctx, civ)) ctx.emit({ type: 'PolicyAffordable', civ }, scope(civ));
}

export function policyCityLost(state: GameState, ctx: RulesContext<Ruleset>, civ: CivId) {
  announcePolicy(state, ctx, civ, canAdopt(state, ctx, civ, undefined, empireSize(state, civ) + 1));
}

export function empireCulture(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  cityCulture: number,
  cityFaith: number,
  roundYieldsIncluded = false,
) {
  const effects = civEffects(state, ctx, civ);
  const faith = Math.max(
    0,
    effects.reduce(
      (total, { effect: { kind, params }, source }) =>
        kind === 'yield.flat' &&
        params.yield === 'faith' &&
        typeof params.amount === 'number' &&
        !(roundYieldsIncluded && source.kind === 'belief')
          ? total + params.amount
          : total,
      cityFaith,
    ),
  );
  const parts = [breakdownPart('BD_CITY_CULTURE', cityCulture, 'base')];
  for (const {
    effect: { kind, params },
    source,
  } of effects) {
    if (
      kind === 'yield.flat' &&
      params.yield === 'culture' &&
      typeof params.amount === 'number' &&
      !(roundYieldsIncluded && (source.kind === 'belief' || source.kind === 'civAbility'))
    )
      parts.push(breakdownPart(source.id, params.amount, 'add', source));
    else if (
      kind === 'yield.fromYield' &&
      params.from === 'faith' &&
      params.to === 'culture' &&
      typeof params.pct === 'number'
    )
      parts.push(
        breakdownPart(
          source.id,
          effectAppliers['yield.fromYield']({ pct: params.pct }, faith),
          'add',
          source,
        ),
      );
  }
  const total = breakdown('T10', parts).total;
  if (total < 0) parts.push(breakdownPart('BD_CLAMP', -total, 'clamp'));
  return breakdown('T10', parts);
}

import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, I18nKey, ResourceId } from '#rules/state/ids.ts';
import { availableCopies } from '#rules/tiles/resources.ts';
import { incomeScale, resourceValue, spareOwnCopies } from './dealItems.ts';
import { canCede, militaryNear, peaceLimits, type PeaceTerms } from './peace.ts';
import { pairOf } from './selectors.ts';
import type { DealItem } from './slice.ts';
import { warScore, warTier } from './warScore.ts';

const TIERS = ['white', 'tribute', 'reparations', 'cession', 'capitulation'] as const;

function peaceItemValue(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  item: DealItem,
  receive: boolean,
) {
  const dip = ctx.rules.constants.DIP!;
  if (item.kind === 'gold') return item.amount;
  if (item.kind === 'goldPerTurn') return item.amount * dip.DEAL_TURNS!;
  if (item.kind === 'city') return 0;
  if (item.kind === 'openBorders') return 10 * incomeScale(state, ctx, civ);
  return resourceValue(state, ctx, civ, item.resource, receive);
}

function caps(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  tier: (typeof TIERS)[number],
) {
  const dip = ctx.rules.constants.DIP!;
  const count = Object.values(state.cities).filter((city) => city.owner === civ).length;
  const scale = 10 * incomeScale(state, ctx, civ);
  return {
    value:
      scale *
      {
        white: 0,
        tribute: dip.PEACE_TRIBUTE_MULT!,
        reparations: dip.PEACE_REPARATIONS_MULT!,
        cession: dip.PEACE_REPARATIONS_MULT!,
        capitulation: dip.PEACE_CAPITULATION_MULT!,
      }[tier],
    cities: tier === 'capitulation' ? Math.ceil(count / 4) : Number(tier === 'cession'),
  };
}

const cessions = (items: readonly DealItem[]) => items.filter((item) => item.kind === 'city');
const peaceNet = (
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  terms: PeaceTerms,
) =>
  terms.take.reduce((n, item) => n + peaceItemValue(state, ctx, civ, item, true), 0) -
  terms.give.reduce((n, item) => n + peaceItemValue(state, ctx, civ, item, false), 0);

function demand(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  other: CivId,
  score: number,
) {
  const dip = ctx.rules.constants.DIP!;
  const war = pairOf(state, civ, other)!.war!;
  const rank = TIERS.indexOf(warTier(score, war.cities[civ] ?? 0));
  const drop = Math.floor(
    (state.meta.turn - war.lastCityChangeTurn) / dip.PEACE_DEMAND_DROP_TURNS!,
  );
  const cap = caps(state, ctx, other, TIERS[Math.max(0, rank - drop)]!);
  const limits = peaceLimits(state, ctx, other);
  const eligible = Object.values(state.cities)
    .filter((city) => canCede(state, ctx.rules, city.id, other, civ))
    .sort((a, b) => b.population - a.population || a.id - b.id);
  return {
    value: Math.min(cap.value, limits.gold + limits.goldPerTurn * dip.DEAL_TURNS!),
    cities: Math.min(cap.cities, eligible.length),
    eligible,
  };
}

function loserCap(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  other: CivId,
  score: number,
  terms: PeaceTerms,
) {
  const war = pairOf(state, civ, other)!.war!;
  const returned = cessions(terms.take).filter(
    (item) => state.cities[item.city]?.founder === civ,
  ).length;
  return caps(
    state,
    ctx,
    civ,
    warTier(
      -score - returned * ctx.rules.constants.DIP!.CITY_RETURN_POINTS!,
      Math.max(0, (war.cities[other] ?? 0) - returned),
    ),
  );
}

export function evaluatePeace(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  other: CivId,
  terms: PeaceTerms,
  onForcedWhitePeace?: () => void,
): I18nKey | null {
  const dip = ctx.rules.constants.DIP!;
  const war = pairOf(state, civ, other)?.war;
  if (!war) return 'DIP_REJECT_PEACE_TERMS';
  if (state.civs[civ]?.kind === 'cityState') return 'deferred-to-WP-111';
  const net = peaceNet(state, ctx, civ, terms);
  const givenCities = cessions(terms.give).length;
  const stalemate =
    state.meta.turn - Math.max(war.lastKillTurn ?? war.since, war.lastCityChangeTurn) >=
    dip.PEACE_STALEMATE_TURNS!;
  const exhausted =
    Math.floor(
      state.civs[civ]!.warWeariness / ctx.rules.constants.CITY!.WAR_WEARINESS_PER_AMENITY!,
    ) >= dip.PEACE_WW_AMENITIES!;
  if ((stalemate || exhausted) && net >= 0 && givenCities === 0) {
    if (!terms.give.length && !terms.take.length) onForcedWhitePeace?.();
    return null;
  }
  const score = warScore(state, ctx.rules, civ, other);
  if (
    score >= dip.PEACE_REFUSE_SCORE! &&
    militaryNear(
      state,
      ctx.rules,
      civ,
      Object.values(state.cities)
        .filter((city) => city.owner === other)
        .map((city) => city.tile),
      dip.PEACE_REFUSE_RANGE!,
    )
  )
    return 'DIP_REJECT_PEACE_ADVANCING';
  if (score >= 0) {
    const target = demand(state, ctx, civ, other, score);
    if (net >= target.value && cessions(terms.take).length >= target.cities) return null;
  } else {
    const cap = loserCap(state, ctx, civ, other, score, terms);
    if (-net <= cap.value && givenCities <= cap.cities) return null;
  }
  return 'DIP_REJECT_PEACE_TERMS';
}

export function peaceSuggest(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  other: CivId,
  mode: 'want' | 'give',
  terms: PeaceTerms = { kind: 'peace', give: [], take: [] },
) {
  const result = { ...terms, give: [...terms.give], take: [...terms.take] };
  if (
    !pairOf(state, civ, other)?.war ||
    [civ, other].some((id) => state.civs[id]?.kind !== 'major')
  )
    return result;
  const want = mode === 'want';
  const score = warScore(state, ctx.rules, civ, other);
  const requested = want ? demand(state, ctx, civ, other, score) : null;
  const target = requested ?? loserCap(state, ctx, civ, other, score, terms);
  const side = want ? result.take : result.give;
  const giver = want ? other : civ;
  if (requested) {
    const ceded = new Set(cessions(side).map((item) => item.city));
    for (const city of requested.eligible) {
      if (ceded.size >= target.cities) break;
      if (ceded.has(city.id)) continue;
      ceded.add(city.id);
      side.push({ kind: 'city', city: city.id });
    }
  }
  const remaining = () => target.value - (want ? 1 : -1) * peaceNet(state, ctx, civ, result);
  const limits = peaceLimits(state, ctx, giver);
  for (const kind of ['gold', 'goldPerTurn'] as const) {
    const rate = (kind === 'gold' ? 1 : ctx.rules.constants.DIP!.DEAL_TURNS!) * 10;
    if (side.some((item) => item.kind === kind) || remaining() <= 0) continue;
    const units = (want ? Math.ceil : Math.floor)(remaining() / rate);
    const amount = Math.min(limits[kind], 10 * units);
    if (amount > 0) side.push({ kind, amount });
  }
  const copies = availableCopies(state, ctx, civ);
  for (const resource of [...(ctx.rules.order.res ?? [])].sort() as ResourceId[]) {
    if (remaining() <= 0) break;
    if (
      ctx.rules.records[resource]?.class !== 'luxury' ||
      side.some((item) => item.kind === 'resource' && item.resource === resource) ||
      spareOwnCopies(state, ctx, giver, resource) <= 0 ||
      (want ? (copies[resource] ?? 0) > 0 : (copies[resource] ?? 0) <= 1)
    )
      continue;
    const item = { kind: 'resource', resource } as const;
    if (want || peaceItemValue(state, ctx, civ, item, false) <= remaining()) side.push(item);
  }
  return result;
}

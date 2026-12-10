import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { allocateId } from '#rules/state/allocate.ts';
import type { CityId, CivId } from '#rules/state/ids.ts';
import { canGrantBorders, canOfferResource, netIncome } from './dealItems.ts';
import { atWar, pairOf, viewOf } from './selectors.ts';
import type { Deal, ProposalTerms } from './slice.ts';
import { endWar, reconcileCityStateWars } from './warLifecycle.ts';

export type PeaceTerms = Extract<ProposalTerms, { kind: 'peace' }>;
const sides = (from: CivId, to: CivId, terms: PeaceTerms) =>
  [
    [from, to, terms.give],
    [to, from, terms.take],
  ] as const;

export function militaryNear(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  tiles: TileIndex[],
  range: number,
) {
  const axial = (tile: TileIndex) => toAxial(tileOffset(tile, state.map.width));
  const targets = tiles.map(axial);
  return Object.values(state.units).some((unit) => {
    const cls = String(rules.records[unit.type]?.class ?? '');
    return (
      unit.owner === civ &&
      rules.records[cls]?.military === true &&
      targets.some((target) => hexDistance(target, axial(unit.tile)) <= range)
    );
  });
}

export function canCede(
  state: Readonly<GameState>,
  rules: Ruleset,
  cityId: CityId,
  from: CivId,
  to: CivId,
) {
  const city = state.cities[cityId];
  if (!city || city.owner !== from || city.captureChoice !== null) return false;
  if (city.founder === to) return true;
  if (
    state.civs[from]?.capital === cityId ||
    state.civs.some((seat) => seat.kind === 'major' && seat.originalCapital === cityId)
  )
    return false;
  const { tiles } = state.map;
  const adjacent = tiles.some(
    ({ city: id, owner }, index) =>
      id === cityId &&
      owner === from &&
      neighbours(state, index).some((at) => tiles[at]!.owner === to),
  );
  return (
    adjacent ||
    militaryNear(state, rules, to, [city.tile], rules.constants.DIP!.CESSION_UNIT_RANGE!)
  );
}

export function peaceLimits(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const dip = ctx.rules.constants.DIP!;
  return {
    gold: 10 * Math.floor((state.civs[civ]!.gold * dip.PEACE_LUMP_MAX_PCT!) / 1000),
    goldPerTurn: 10 * Math.floor((netIncome(state, ctx, civ) * dip.PEACE_GPT_MAX_PCT!) / 100),
  };
}

export function validatePeace(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  to: CivId,
  terms: PeaceTerms,
) {
  const war = pairOf(state, from, to)?.war;
  if (!war) return 'ERR_DIP_NOT_AT_WAR';
  if (state.meta.turn < war.since + ctx.rules.constants.DIP!.MIN_WAR_TURNS!)
    return 'ERR_DIP_MIN_WAR';
  const locked = (a: CivId, b: CivId) => {
    const partner = war.jointPartners[a];
    return partner != null && state.civs[partner]?.alive && atWar(state, partner, b);
  };
  if (
    war.separatePeaceAfter !== null &&
    state.meta.turn < war.separatePeaceAfter &&
    (locked(from, to) || locked(to, from))
  )
    return 'ERR_DIP_JOINT_WAR_LOCK';
  const cityState = [from, to].some((civ) => state.civs[civ]?.kind === 'cityState');
  if (cityState && (terms.give.length || terms.take.length)) return 'ERR_DIP_ITEM_UNAVAILABLE';
  for (const [giver, receiver, items] of sides(from, to, terms)) {
    const seen = new Set<string>();
    const limits = peaceLimits(state, ctx, giver);
    for (const item of items) {
      const key =
        item.kind === 'city'
          ? `city:${item.city}`
          : item.kind === 'resource'
            ? `resource:${item.resource}`
            : item.kind;
      if (seen.has(key)) return 'ERR_DIP_ITEM_UNAVAILABLE';
      seen.add(key);
      if (item.kind === 'city') {
        if (!canCede(state, ctx.rules, item.city, giver, receiver))
          return 'ERR_DIP_CITY_NOT_TRADABLE';
      } else if (item.kind === 'gold' || item.kind === 'goldPerTurn') {
        const valid = Number.isSafeInteger(item.amount) && item.amount > 0;
        if (!valid || item.amount > limits[item.kind]) return 'ERR_DIP_ITEM_UNAVAILABLE';
      } else if (item.kind === 'openBorders') {
        if (!canGrantBorders(state, giver, receiver)) return 'ERR_DIP_ITEM_UNAVAILABLE';
      } else if (!canOfferResource(state, ctx, giver, item.resource))
        return 'ERR_DIP_ITEM_UNAVAILABLE';
    }
  }
  return null;
}

export function applyPeace(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  to: CivId,
  terms: PeaceTerms,
) {
  const items: Deal['items'] = [];
  const cessions: { to: CivId; city: CityId }[] = [];
  for (const [giver, receiver, side] of sides(from, to, terms)) {
    for (const item of side) {
      if (item.kind === 'gold') {
        addGold(state, ctx, giver, -item.amount, 'deal');
        addGold(state, ctx, receiver, item.amount, 'deal');
      } else if (item.kind === 'city') cessions.push({ to: receiver, city: item.city });
      else {
        items.push({ from: giver, item });
        if (item.kind === 'openBorders') viewOf(state, giver, receiver)!.openBorders = true;
      }
    }
  }
  if (items.length) {
    const id = allocateId(state.meta);
    const start = state.meta.turn;
    state.diplomacy.deals[id] = {
      id,
      a: from,
      b: to,
      items,
      start,
      origin: 'peace',
      end: start + ctx.rules.constants.DIP!.DEAL_TURNS!,
      missingTurns: { [from]: 0, [to]: 0 },
    };
    ctx.emit(
      { type: 'DealConcluded', deal: id, a: from, b: to },
      { civs: [from, to], tiles: [], global: false },
    );
  }
  for (const { city, to: receiver } of cessions)
    transferCity(state, ctx, state.cities[city]!, receiver, 'ceded');
  const cityState = state.cityStates.states[to];
  if (cityState) cityState.directWars = cityState.directWars.filter((id) => id !== from);
  endWar(state, ctx, from, to);
  reconcileCityStateWars(state, ctx);
}

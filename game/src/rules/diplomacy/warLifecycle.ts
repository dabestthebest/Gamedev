import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { warTargets } from '#rules/citystates/diplomacy.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CasusBelliId, CivId } from '#rules/state/ids.ts';
import { addPair, pairKey } from './contact.ts';
import { endDeal } from './delivery.ts';
import { atWar, pairOf, viewOf } from './selectors.ts';

const scope = (civs: CivId[]) => ({ tiles: [], civs, global: false });

export function beginWar(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  target: CivId,
  cause: CasusBelliId,
  breaker = civ,
) {
  const pair = addPair(state, pairKey(civ, target));
  const turn = state.meta.turn;
  pair.status = 'war';
  pair.peaceTreatyUntil = null;
  pair.war = {
    since: turn,
    aggressor: civ,
    casusBelli: cause,
    points: { [civ]: 0, [target]: 0 },
    cities: { [civ]: 0, [target]: 0 },
    lastCityChangeTurn: turn,
    lastCombatTurn: null,
    lastKillTurn: null,
    jointPartners: { [civ]: null, [target]: null },
    separatePeaceAfter: null,
  };
  ctx.observeWar?.(state, civ, target, { kind: 'started' });
  for (const deal of Object.values(state.diplomacy.deals))
    if (pairKey(deal.a, deal.b) === pairKey(civ, target)) endDeal(state, ctx, deal, 'war', breaker);
  for (const [a, b] of [
    [civ, target],
    [target, civ],
  ] as const) {
    const view = viewOf(state, a, b);
    if (view) {
      view.openBorders = false;
      view.massingWarned = null;
    }
  }
  for (const { id, from, to } of Object.values(state.diplomacy.proposals))
    if (pairKey(from, to) === pairKey(civ, target)) delete state.diplomacy.proposals[id];
}

export function endWar(state: GameState, ctx: RulesContext<Ruleset>, a: CivId, b: CivId) {
  const pair = pairOf(state, a, b)!;
  pair.status = 'peace';
  pair.war = null;
  pair.lastPeaceTurn = state.meta.turn;
  pair.peaceTreatyUntil = state.meta.turn + ctx.rules.constants.DIP!.PEACE_TREATY_TURNS!;
  ctx.emit({ type: 'PeaceMade', a, b }, scope([a, b]));
  ctx.requestRelocation([a, b]);
}

export function reconcileCityStateWars(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  joined?: CivId[],
) {
  const majors = state.civs.filter(({ alive, kind }) => alive && kind === 'major');
  for (const { id, alive, kind } of state.civs) {
    if (!alive || kind !== 'cityState') continue;
    const targets = warTargets(state, id);
    for (const { id: major } of majors) {
      const shouldFight = targets.includes(major);
      const fighting = atWar(state, id, major);
      if (shouldFight && !fighting) {
        beginWar(state, ctx, id, major, 'casus.justified');
        if (joined) {
          if (!joined.includes(id)) joined.push(id);
        } else {
          ctx.emit(
            {
              type: 'WarDeclared',
              aggressor: id,
              target: major,
              casusBelli: 'casus.justified',
              joined: [],
              reason: null,
            },
            scope([id, major]),
          );
        }
        ctx.requestRelocation([id, major]);
      } else if (!shouldFight && fighting) endWar(state, ctx, id, major);
    }
  }
}

export function resetCityStateWars(state: GameState, cityState: CivId) {
  for (const { id, kind } of state.civs) {
    if (kind !== 'major') continue;
    const pair = pairOf(state, cityState, id);
    if (!pair) continue;
    pair.status = 'peace';
    pair.war = null;
    pair.peaceTreatyUntil = null;
  }
}

export function closeEliminatedRelations(state: GameState, ctx: RulesContext<Ruleset>, civ: CivId) {
  if (state.civs[civ]?.kind !== 'major') return;
  for (const deal of Object.values(state.diplomacy.deals))
    if (deal.a === civ || deal.b === civ) endDeal(state, ctx, deal, 'eliminated');
  for (const { id, from, to } of Object.values(state.diplomacy.proposals))
    if (from === civ || to === civ) delete state.diplomacy.proposals[id];
  for (const { id } of state.civs) {
    const pair = state.diplomacy.pairs[pairKey(civ, id)];
    if (!pair) continue;
    const a = Math.min(civ, id);
    const b = Math.max(civ, id);
    for (const kind of ['friendship', 'defensivePact', 'alliance'] as const) {
      if (!pair[kind]) continue;
      pair[kind] = null;
      ctx.emit({ type: 'TreatyEnded', a, b, kind, cause: 'eliminated' }, scope([a, b]));
    }
    pair.status = 'peace';
    pair.war = null;
    pair.peaceTreatyUntil = null;
    for (const view of [viewOf(state, civ, id), viewOf(state, id, civ)])
      if (view) view.openBorders = false;
  }
  reconcileCityStateWars(state, ctx);
}

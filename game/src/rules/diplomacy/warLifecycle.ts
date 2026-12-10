import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CasusBelliId, CivId } from '#rules/state/ids.ts';
import { addPair, pairKey } from './contact.ts';
import { atWar, pairOf, viewOf } from './selectors.ts';

const scope = (civs: CivId[]) => ({ tiles: [], civs, global: false });

export function beginWar(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  target: CivId,
  cause: CasusBelliId,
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
  for (const { id, a, b } of Object.values(state.diplomacy.deals))
    if (pairKey(a, b) === pairKey(civ, target)) {
      delete state.diplomacy.deals[id];
      ctx.emit({ type: 'DealEnded', deal: id, a, b, cause: 'war' }, scope([a, b]));
    }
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
    const record = state.cityStates.states[id];
    if (!record || record.city === null) continue;
    for (const { id: major } of majors) {
      const shouldFight =
        record.directWars.includes(major) ||
        (record.suzerain !== null &&
          major !== record.suzerain &&
          atWar(state, record.suzerain, major));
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

export function closeEliminatedRelations(state: GameState, ctx: RulesContext<Ruleset>, civ: CivId) {
  if (state.civs[civ]?.kind !== 'major') return;
  for (const { id, a, b } of Object.values(state.diplomacy.deals))
    if (a === civ || b === civ) {
      delete state.diplomacy.deals[id];
      ctx.emit({ type: 'DealEnded', deal: id, a, b, cause: 'eliminated' }, scope([a, b]));
    }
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

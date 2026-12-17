import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import { pendingDedications } from '#rules/eras/dedications.ts';
import { freeCityOffers } from '#rules/loyalty/pressure.ts';
import { canFoundReligion } from '#rules/religion/founding.ts';
import { canFoundPantheon } from '#rules/religion/pantheons.ts';
import type { CivId } from '#rules/state/ids.ts';
import { traderNeedsOrders } from '#rules/trade/routes.ts';

export function getBlockers(state: Readonly<GameState>, civ: CivId, ctx: RulesContext<Ruleset>) {
  const blockers = [];
  if (pendingDedications(state, civ)) blockers.push({ kind: 'dedication', hard: true });
  if (state.world.villageOffers[civ]) blockers.push({ kind: 'villageReward', hard: true });
  if (canFoundReligion(state, ctx.rules, civ))
    blockers.push({ kind: 'foundReligion', hard: false });
  if (!state.civs[civ]?.isHuman) {
    if (state.civs[civ]?.kind === 'cityState')
      for (const { id, owner, queue } of Object.values(state.cities))
        if (owner === civ && !queue.length)
          blockers.push({ kind: 'chooseProduction', city: id, hard: false });
    if (canFoundPantheon(state, ctx.rules, civ)) blockers.push({ kind: 'pantheon', hard: false });
    return blockers;
  }
  const cities = Object.values(state.cities).filter((city) => city.owner === civ);
  for (const { id, captureChoice } of cities)
    if (captureChoice) blockers.push({ kind: 'captureChoice', city: id, hard: true });
  for (const city of freeCityOffers(state, civ))
    blockers.push({ kind: 'freeCityOffer', city, hard: true });
  if (!state.tech.civs[civ]?.queue.length) blockers.push({ kind: 'chooseResearch', hard: false });
  for (const { id, queue } of cities)
    if (!queue.length) blockers.push({ kind: 'chooseProduction', city: id, hard: false });
  if (canFoundPantheon(state, ctx.rules, civ)) blockers.push({ kind: 'pantheon', hard: false });
  const traders = new Set(traderNeedsOrders(state, ctx, civ));
  for (const unit of Object.values(state.units))
    if (
      unit.owner === civ &&
      (unit.type === 'unit.trader'
        ? traders.has(unit.id)
        : unit.moves > 0 && !unit.order && !unit.movementLocked)
    )
      blockers.push({ kind: 'unitsNeedOrders', unit: unit.id, hard: false });
  if (Object.values(state.diplomacy.proposals).some(({ to }) => to === civ))
    blockers.push({ kind: 'proposal', hard: false });
  return blockers;
}

export function nextTurnSeat(state: Readonly<GameState>, after: CivId) {
  return state.civs.find(({ alive, id }) => alive && id > after);
}

const system = {
  id: 'turn',
  order: 230,
  commands: {
    Retire: {
      validate(state, { civ }) {
        return !state.civs[civ]?.isHuman
          ? { ok: false, reason: 'ERR_TURN_RETIRE_NOT_HUMAN', params: {} }
          : state.victory.winner !== null
            ? { ok: false, reason: 'ERR_TURN_RETIRE_DECIDED', params: {} }
            : { ok: true };
      },
      apply(state, _command, ctx) {
        state.victory.retiredTurn = state.meta.turn;
        state.victory.resume = null;
        state.meta.phase = 'ended';
        ctx.emit(
          { type: 'GameEnded', winner: null, victoryType: null, humanResult: 'retired' },
          { tiles: [], civs: [], global: true },
        );
      },
      legal: (_state, civ) => [{ type: 'Retire', civ }],
    },
    ContinueAfterVictory: {
      validate(state, { civ }) {
        return state.meta.phase === 'ended' &&
          state.victory.winner !== null &&
          !state.victory.continued &&
          state.victory.resume &&
          state.civs[civ]?.isHuman &&
          state.civs[civ].alive
          ? { ok: true }
          : { ok: false, reason: 'ERR_TURN_CONTINUE_NOT_ALLOWED', params: {} };
      },
      apply(state, { civ }, ctx) {
        const { phase, activeCiv } = state.victory.resume!;
        state.victory.continued = true;
        state.victory.resume = null;
        state.meta.phase = phase;
        state.meta.activeCiv = activeCiv;
        ctx.emit({ type: 'GameContinued', civ }, { tiles: [], civs: [], global: true });
      },
      legal: (_state, civ) => [{ type: 'ContinueAfterVictory', civ }],
    },
    EndTurn: {
      validate(state, { civ, force }, ctx) {
        const blocker = getBlockers(state, civ, ctx).find((entry) => !force || entry.hard);
        return blocker
          ? { ok: false, reason: 'ERR_TURN_BLOCKED', params: { kind: blocker.kind } }
          : { ok: true };
      },
      apply(state, { civ }, ctx) {
        ctx.emit({ type: 'CivTurnEnded', civ }, { tiles: [], civs: [civ], global: false });
        const next = nextTurnSeat(state, civ);
        if (!next) return;
        state.meta.activeCiv = next.id;
        state.meta.phase = next.isHuman ? 'player' : 'ai';
        ctx.emit(
          { type: 'CivTurnStarted', civ: next.id },
          { tiles: [], civs: [next.id], global: false },
        );
      },
      legal: (_state, civ) => [{ type: 'EndTurn', civ, force: false }],
    },
  },
  deferredCommands: ['Debug'],
  reactions: {},
  settle: null,
  invariants: [],
  roundSteps: {
    begin(_state: GameState, ctx: RulesContext<Ruleset>) {
      ctx.emit({ type: 'RoundStarted' }, { tiles: [], civs: [], global: true });
    },
    advance(state: GameState, ctx: RulesContext<Ruleset>) {
      const first = state.civs.find(({ alive }) => alive)!;
      state.meta.turn++;
      state.meta.activeCiv = first.id;
      state.meta.phase = first.isHuman ? 'player' : 'ai';
      ctx.emit({ type: 'TurnStarted' }, { tiles: [], civs: [], global: true });
      ctx.emit(
        { type: 'CivTurnStarted', civ: first.id },
        { tiles: [], civs: [first.id], global: false },
      );
    },
  },
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

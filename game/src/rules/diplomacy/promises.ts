import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, PromiseKindId } from '#rules/state/ids.ts';
import { applyAttitudeModifier } from './attitude.ts';
import { changeGrievances } from './grievances.ts';
import { nearCity } from './promisePreview.ts';
import { attitude, isMet, viewOf } from './selectors.ts';

const scope = (a: CivId, b: CivId) => ({ civs: [a, b], tiles: [], global: false });
const major = (state: Readonly<GameState>, civ: CivId) =>
  state.civs[civ]?.alive && state.civs[civ]?.kind === 'major';

export function promiseRefusal(
  state: Readonly<GameState>,
  rules: Ruleset,
  asker: CivId,
  recipient: CivId,
  kind: PromiseKindId,
  response: boolean,
) {
  if (asker === recipient || !major(state, asker) || !major(state, recipient))
    return 'ERR_DIP_NOT_MAJOR';
  if (!isMet(state, asker, recipient)) return 'ERR_DIP_NOT_MET';
  const view = viewOf(state, asker, recipient);
  if (!response && (view?.cooldowns[`promise:${kind}`] ?? 0) > state.meta.turn)
    return 'ERR_DIP_COOLDOWN';
  const dip = rules.constants.DIP!;
  const since = state.meta.turn - dip.PROMISE_TRIGGER_TURNS!;
  const triggered =
    kind === 'promise.no_settling'
      ? Object.values(state.cities).some(
          (city) =>
            city.founder === recipient &&
            city.foundedTurn >= since &&
            nearCity(state, city.tile, asker, dip.SETTLE_NEAR_RANGE!),
        )
      : kind === 'promise.no_war'
        ? (view?.troopsOnBorder ?? 0) >= dip.TROOPS_BORDER_TURNS!
        : view?.modifiers.some(
            ({ key, since: turn }) =>
              turn >= since &&
              (key === 'attitude.converted_our_cities' ||
                key === 'attitude.converted_our_holy_city'),
          );
  return triggered ? null : 'ERR_DIP_NO_TRIGGER';
}

export function evaluatePromise(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  asker: CivId,
  recipient: CivId,
  kind: PromiseKindId,
) {
  if ((attitude(state, ctx.rules, recipient, asker, ctx.options)?.total ?? 0) < 0)
    return 'DIP_REJECT_ATTITUDE';
  return kind === 'promise.no_war' && state.ai[recipient]?.plannedWar?.target === asker
    ? 'DIP_REJECT_PLANNED_WAR'
    : null;
}

export function answerPromise(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  asker: CivId,
  recipient: CivId,
  kind: PromiseKindId,
  accepted: boolean,
) {
  const view = viewOf(state, asker, recipient)!;
  const dip = ctx.rules.constants.DIP!;
  if (accepted) {
    const turn = state.meta.turn;
    view.promises = view.promises.filter((promise) => promise.kind !== kind);
    view.promises.push({ kind, made: turn, until: turn + dip.PROMISE_TURNS!, state: 'active' });
    ctx.emit(
      { type: 'PromiseMade', by: recipient, to: asker, promise: kind },
      scope(asker, recipient),
    );
  } else {
    changeGrievances(state, asker, recipient, 'other', dip.G_PROMISE_REFUSED!);
    applyAttitudeModifier(state, ctx, asker, recipient, 'attitude.refused_promise');
  }
}

export function breakPromise(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  asker: CivId,
  recipient: CivId,
  kind: PromiseKindId,
) {
  const promise = viewOf(state, asker, recipient)?.promises.find(
    (record) => record.kind === kind && record.state === 'active',
  );
  if (!promise) return;
  const dip = ctx.rules.constants.DIP!;
  promise.state = 'broken';
  promise.until = state.meta.turn + dip.PROMISE_FORMAL_WINDOW!;
  changeGrievances(state, asker, recipient, 'other', dip.G_PROMISE_BROKEN!);
  applyAttitudeModifier(state, ctx, asker, recipient, 'attitude.broke_promise');
  ctx.emit(
    { type: 'PromiseBroken', by: recipient, to: asker, promise: kind },
    scope(asker, recipient),
  );
}

export function expirePromises(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  asker: CivId,
  recipient: CivId,
) {
  const view = viewOf(state, asker, recipient);
  if (!view) return;
  view.promises = view.promises.filter((promise) => {
    if (promise.until > state.meta.turn + 1) return true;
    if (promise.state === 'active')
      applyAttitudeModifier(state, ctx, asker, recipient, 'attitude.kept_promise');
    return false;
  });
}

import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { recordDirectWar, updateSuzerain } from '#rules/citystates/suzerain.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import type { CasusBelliId, CivId } from '#rules/state/ids.ts';
import { applyAttitudeModifier } from './attitude.ts';
import { changeGrievances } from './grievances.ts';
import { breakPromise } from './promises.ts';
import { beginWar, reconcileCityStateWars } from './warLifecycle.ts';
import {
  allied,
  atWar,
  attitude,
  denounced,
  hasTreaty,
  isMet,
  pact,
  pairOf,
  viewOf,
} from './selectors.ts';

const major = (state: Readonly<GameState>, id: CivId) =>
  state.civs[id]?.alive && state.civs[id]?.kind === 'major';
const scope = (civs: CivId[]) => ({ tiles: [], civs, global: false });

export function casusBelli(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  target: CivId,
): CasusBelliId {
  if (state.civs[target]?.kind === 'cityState')
    return state.civs.some(({ id }) => allied(state, civ, id) && atWar(state, id, target))
      ? 'casus.justified'
      : 'casus.surprise';
  if (
    Object.values(state.cities).some(
      (city) => city.owner === target && (city.founder === civ || allied(state, civ, city.founder)),
    ) ||
    state.civs.some(
      ({ id, kind, alive }) =>
        kind === 'cityState' &&
        alive &&
        state.cityStates.states[id]?.suzerain === civ &&
        atWar(state, id, target),
    )
  )
    return 'casus.justified';
  if (
    [
      [civ, target],
      [target, civ],
    ].some(
      ([a, b]) =>
        denounced(state, rules, a!, b!) &&
        state.meta.turn - viewOf(state, a!, b!)!.denounced! >=
          rules.constants.DIP!.FORMAL_WAR_DENOUNCE_TURNS!,
    ) ||
    viewOf(state, civ, target)?.promises.some(
      (promise) => promise.state === 'broken' && promise.until > state.meta.turn,
    ) ||
    (!state.civs[target]?.isHuman &&
      (attitude(state, rules, target, civ)?.total ?? 0) <= rules.constants.DIP!.HOSTILE_MAX!)
  )
    return 'casus.formal';
  return 'casus.surprise';
}

export function warGate(state: Readonly<GameState>, civ: CivId, target: CivId) {
  const seat = state.civs[target];
  if (civ === target || !seat?.alive || (seat.kind !== 'major' && seat.kind !== 'cityState'))
    return 'ERR_DIP_NOT_MAJOR';
  if (!isMet(state, civ, target)) return 'ERR_DIP_NOT_MET';
  const pair = pairOf(state, civ, target)!;
  if (pair.status === 'war') return 'ERR_DIP_AT_WAR';
  if (pair.peaceTreatyUntil !== null && state.meta.turn < pair.peaceTreatyUntil)
    return 'ERR_DIP_PEACE_TREATY';
  if (hasTreaty(state, civ, target)) return 'ERR_DIP_TREATY_ACTIVE';
  if (state.cityStates.states[target]?.suzerain === civ) return 'ERR_CS_WAR_SUZERAIN';
  return null;
}

export function aiWarGate(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  target: CivId,
  acceptingJointWar = false,
) {
  if (state.civs[civ]?.isHuman || !major(state, target)) return null;
  const dip = ctx.rules.constants.DIP!;
  if (state.civs[target]?.isHuman) {
    const difficulty = state.meta.setup.difficulty;
    const profile = ctx.rules.aiProfiles?.difficulties[difficulty];
    if (!profile) throw new Error(`Missing AI difficulty profile: ${difficulty}`);
    if (state.meta.turn < profile.warGraceTurn) return 'ERR_DIP_GRACE';
  }
  const band = attitude(state, ctx.rules, civ, target)?.total ?? 0;
  if (acceptingJointWar) return band >= dip.FRIENDLY_MIN! ? 'ERR_DIP_AI_GATE' : null;
  const limit =
    band <= dip.HOSTILE_MAX!
      ? dip.WAR_MOTIVATION_HOSTILE!
      : band <= dip.UNFRIENDLY_MAX!
        ? dip.WAR_MOTIVATION_UNFRIENDLY!
        : dip.WAR_MOTIVATION_NEUTRAL!;
  if (band >= dip.FRIENDLY_MIN! || (state.ai[civ]?.motivation[target] ?? 0) <= limit)
    return 'ERR_DIP_AI_GATE';
  const warning = viewOf(state, civ, target)?.massingWarned;
  return warning == null || state.meta.turn < warning + dip.TROOPS_MASSING_LEAD!
    ? 'ERR_DIP_NO_WARNING'
    : null;
}

export function declare(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  target: CivId,
  partner?: CivId,
) {
  const cause = partner === undefined ? casusBelli(state, ctx.rules, civ, target) : 'casus.formal';
  beginWar(state, ctx, civ, target, cause);
  const pair = pairOf(state, civ, target)!;
  const dip = ctx.rules.constants.DIP!;
  if (partner !== undefined) {
    pair.war!.jointPartners[civ] = partner;
    pair.war!.separatePeaceAfter = state.meta.turn + dip.JOINT_WAR_LOCK_TURNS!;
  }
  const event = { aggressor: civ, target, casusBelli: cause };
  const cityState = state.cityStates.states[target];
  if (cityState) {
    recordDirectWar(state, target, civ);
    cityState.envoys[civ] = 0;
    for (const { id } of state.civs)
      if (id !== civ && major(state, id) && (cityState.envoys[id] ?? 0) > 0)
        changeGrievances(
          state,
          id,
          civ,
          'war',
          cityState.suzerain === id ? dip.G_CS_WAR_SUZERAIN! : dip.G_CS_WAR_ENVOY!,
        );
    updateSuzerain(state, ctx, target);
  }
  if (
    pair.treatyEndedBy === civ &&
    pair.treatyEndedTurn !== null &&
    state.meta.turn - pair.treatyEndedTurn <= dip.BETRAYAL_WINDOW!
  ) {
    applyAttitudeModifier(state, ctx, target, civ, 'attitude.betrayed_us');
    for (const { id } of state.civs)
      if (
        id !== civ &&
        id !== target &&
        major(state, id) &&
        isMet(state, id, target) &&
        isMet(state, id, civ)
      )
        applyAttitudeModifier(state, ctx, id, civ, 'attitude.backstabber');
  }
  const victim = viewOf(state, target, civ);
  if (victim) {
    breakPromise(state, ctx, target, civ, 'promise.no_war');
    victim.modifiers = victim.modifiers.filter(({ key }) => key !== 'attitude.gifts');
  }
  const joined: CivId[] = [];
  if (major(state, target)) {
    for (const { id } of state.civs)
      if (
        id !== civ &&
        id !== target &&
        major(state, id) &&
        pact(state, id, target) &&
        !warGate(state, id, civ)
      ) {
        beginWar(state, ctx, id, civ, 'casus.justified', civ);
        joined.push(id);
      }
  }
  reconcileCityStateWars(state, ctx, joined);
  const plan = state.civs[civ]?.isHuman ? null : state.ai[civ]?.plannedWar;
  const reason = plan?.target === target ? plan.reason : null;
  const audience = state.civs
    .filter(
      ({ id, kind, alive }) =>
        alive &&
        kind === 'major' &&
        (id === civ || id === target || isMet(state, id, civ) || isMet(state, id, target)),
    )
    .map(({ id }) => id);
  ctx.emit({ type: 'WarDeclared', ...event, joined, reason }, scope(audience));
  ctx.requestRelocation([civ, target, ...joined]);
}

export const declareWar: CommandHandler<CommandOf<'DeclareWar'>, Ruleset> = {
  validate(state, { civ, target }, ctx) {
    const reason = warGate(state, civ, target) ?? aiWarGate(state, ctx, civ, target);
    return reason ? { ok: false, reason, params: {} } : { ok: true };
  },
  apply(state, { civ, target }, ctx) {
    declare(state, ctx, civ, target);
  },
  legal(state, civ, ctx) {
    return state.civs
      .filter(({ id }) => !warGate(state, civ, id) && !aiWarGate(state, ctx, civ, id))
      .map(({ id: target }) => ({ type: 'DeclareWar', civ, target }));
  },
};

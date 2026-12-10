import { AI_POWER_X100 } from '#core/_generated/tables.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { applyAttitudeModifier } from './attitude.ts';
import {
  allied,
  allowsMultilateralTreaties,
  atWar,
  attitude,
  denouncedEither,
  friends,
  isMet,
  pact,
  pairOf,
  viewOf,
} from './selectors.ts';

export const treatyKinds = ['friendship', 'defensivePact', 'alliance'] as const;
export type TreatyKind = (typeof treatyKinds)[number];
const scope = (a: CivId, b: CivId) => ({ civs: [a, b], tiles: [], global: false });
const major = (state: Readonly<GameState>, civ: CivId) =>
  state.civs[civ]?.kind === 'major' && state.civs[civ]?.alive;

function power(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  return Object.values(state.units).reduce((sum, unit) => {
    const row = rules.records[unit.type];
    const cls = row?.class;
    return unit.owner === civ &&
      unit.hp > 0 &&
      typeof cls === 'string' &&
      rules.records[cls]?.military === true
      ? sum + Math.floor(((AI_POWER_X100[Number(row?.cs)] ?? 0) * unit.hp) / 100)
      : sum;
  }, 0);
}

const relations = { friendship: friends, defensivePact: pact, alliance: allied };
const partnerConflict = (state: Readonly<GameState>, from: CivId, to: CivId) =>
  state.civs.some(({ id }) => major(state, id) && friends(state, to, id) && atWar(state, from, id));

export function treatyRefusal(
  state: Readonly<GameState>,
  rules: Ruleset,
  a: CivId,
  b: CivId,
  kind: TreatyKind,
) {
  if (a === b || !major(state, a) || !major(state, b)) return 'ERR_DIP_NOT_MAJOR';
  if (!isMet(state, a, b)) return 'ERR_DIP_NOT_MET';
  if (atWar(state, a, b)) return 'ERR_DIP_AT_WAR';
  if (denouncedEither(state, rules, a, b)) return 'ERR_DIP_DENOUNCED';
  if (relations[kind](state, a, b)) return 'ERR_DIP_ALREADY';
  if (partnerConflict(state, a, b) || partnerConflict(state, b, a))
    return 'ERR_DIP_AT_WAR_WITH_PARTNER';
  if (kind === 'friendship') return null;
  const tech = kind === 'defensivePact' ? 'tech.chivalry' : 'tech.education';
  if (![a, b].every((id) => state.tech.civs[id]?.known.includes(tech))) return 'ERR_DIP_TECH';
  if (kind === 'defensivePact') {
    if (!allowsMultilateralTreaties(state)) return 'ERR_DIP_FEW_MAJORS';
    if (
      state.civs.some(({ id }) => major(state, id) && (atWar(state, a, id) || atWar(state, b, id)))
    )
      return 'ERR_DIP_AT_WAR';
  } else {
    const record = pairOf(state, a, b)?.friendship;
    if (
      !record ||
      record.noticeBy !== null ||
      record.since > state.meta.turn - rules.constants.DIP!.ALLIANCE_FRIENDSHIP_MIN_TURNS!
    )
      return 'ERR_DIP_FRIENDSHIP_TOO_RECENT';
  }
  return null;
}

export function evaluateTreaty(
  state: Readonly<GameState>,
  rules: Ruleset,
  from: CivId,
  to: CivId,
  kind: TreatyKind,
) {
  const dip = rules.constants.DIP!;
  const threshold = {
    friendship: dip.DOF_ACCEPT!,
    defensivePact: dip.PACT_ACCEPT!,
    alliance: dip.ALLIANCE_ACCEPT!,
  };
  if ((attitude(state, rules, to, from)?.total ?? 0) < threshold[kind])
    return 'DIP_REJECT_ATTITUDE';
  if (
    kind === 'defensivePact' &&
    100 * power(state, rules, from) < dip.PACT_STRENGTH_MIN_PCT! * power(state, rules, to)
  )
    return 'DIP_REJECT_STRENGTH';
  if ((viewOf(state, to, from)?.untrustworthyUntil ?? 0) > state.meta.turn)
    return 'DIP_REJECT_UNTRUSTWORTHY';
  if (kind === 'friendship' && state.ai[to]?.plannedWar?.target === from)
    return 'DIP_REJECT_PLANNED_WAR';
  if (kind === 'defensivePact' && partnerConflict(state, from, to)) return 'DIP_REJECT_ATTITUDE';
  return null;
}

export function signTreaty(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  a: CivId,
  b: CivId,
  kind: TreatyKind,
) {
  const pair = pairOf(state, a, b)!;
  const since = state.meta.turn;
  if (kind === 'alliance')
    pair.alliance = {
      since,
      level: 1,
      points: 0,
      endsTurn: null,
      noticeBy: null,
      lastEurekaTurn: null,
    };
  else pair[kind] = { since, until: null, noticeBy: null };
  ctx.emit({ type: 'TreatySigned', a, b, kind, target: null }, scope(a, b));
}

export const cancelTreaty: CommandHandler<CommandOf<'CancelTreaty'>, Ruleset> = {
  validate(state, { civ, target, kind }) {
    const record = pairOf(state, civ, target)?.[kind];
    if (!record) return { ok: false, reason: 'ERR_DIP_NO_TREATY', params: {} };
    if (record.noticeBy !== null) return { ok: false, reason: 'ERR_DIP_ALREADY', params: {} };
    return { ok: true };
  },
  apply(state, { civ, target, kind }, ctx) {
    const pair = pairOf(state, civ, target)!;
    const record = pair[kind]!;
    const dip = ctx.rules.constants.DIP!;
    const minimum = dip.TREATY_MIN_TURNS!;
    let end = Math.max(state.meta.turn + dip.TREATY_NOTICE_TURNS!, record.since + minimum);
    record.noticeBy = civ;
    if (kind === 'friendship' && pair.alliance) {
      end = Math.max(end, pair.alliance.since + minimum);
      if (pair.alliance.noticeBy === null) {
        pair.alliance.noticeBy = civ;
        pair.alliance.endsTurn = end;
      }
    }
    if ('until' in record) record.until = end;
    else record.endsTurn = end;
  },
  legal(state, civ) {
    return state.civs.flatMap(({ id: target }) =>
      treatyKinds.flatMap((kind) =>
        pairOf(state, civ, target)?.[kind]?.noticeBy === null
          ? [{ type: 'CancelTreaty', civ, target, kind }]
          : [],
      ),
    );
  },
};

export function updateTreaties(state: GameState, ctx: RulesContext<Ruleset>) {
  const turn = state.meta.turn;
  const majors = state.civs
    .filter(({ id }) => major(state, id))
    .map(({ id }) => id)
    .sort((a, b) => a - b);
  for (const a of majors)
    for (const b of majors) {
      if (a >= b) continue;
      const pair = pairOf(state, a, b);
      if (!pair) continue;
      for (const kind of treatyKinds) {
        const record = pair[kind];
        if (!record) continue;
        const end = 'until' in record ? record.until : record.endsTurn;
        if (end === null || end > turn + 1) continue;
        pair[kind] = null;
        pair.treatyEndedTurn = turn;
        pair.treatyEndedBy = record.noticeBy;
        ctx.emit({ type: 'TreatyEnded', a, b, kind, cause: 'cancelled' }, scope(a, b));
        if (kind === 'friendship') {
          applyAttitudeModifier(state, ctx, a, b, 'attitude.past_friendship');
          applyAttitudeModifier(state, ctx, b, a, 'attitude.past_friendship');
        } else if (kind === 'alliance') ctx.requestRelocation([a, b]);
      }
    }
}

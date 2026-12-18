import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { difficultyRow } from '#rules/engine/difficulty.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { atWar } from '#rules/movement/selectors.ts';
import { stateReligion } from '#rules/religion/founding.ts';
import type { AttitudeModifierId, CivId } from '#rules/state/ids.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import { routesBetween } from '#rules/trade/selectors.ts';
import { agendaStance } from './agendas.ts';
import { pairKey } from './contact.ts';

export { atWar, routesBetween };
export const pairOf = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  state.diplomacy.pairs[pairKey(a, b)];
export const viewOf = (state: Readonly<GameState>, from: CivId, to: CivId) =>
  state.diplomacy.views[`${from}>${to}`];
export const isMet = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  pairOf(state, a, b)?.met != null;
export const allied = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  pairOf(state, a, b)?.alliance != null;
export const friends = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  allied(state, a, b) || pairOf(state, a, b)?.friendship != null;
export const pact = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  allied(state, a, b) || pairOf(state, a, b)?.defensivePact != null;
export const hasTreaty = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  friends(state, a, b) || pact(state, a, b);
export const allowsMultilateralTreaties = (state: Readonly<GameState>) =>
  state.civs.filter(({ kind, alive }) => kind === 'major' && alive).length >= 3;
export const grantsPassage = (state: Readonly<GameState>, owner: CivId, mover: CivId) =>
  isMet(state, owner, mover) &&
  (allied(state, owner, mover) || viewOf(state, owner, mover)?.openBorders === true);
export const denounced = (state: Readonly<GameState>, rules: Ruleset, from: CivId, to: CivId) => {
  const since = viewOf(state, from, to)?.denounced;
  return since != null && state.meta.turn < since + rules.constants.DIP!.DENOUNCE_TURNS!;
};
export const denouncedEither = (state: Readonly<GameState>, rules: Ruleset, a: CivId, b: CivId) =>
  denounced(state, rules, a, b) || denounced(state, rules, b, a);
export const attitudeHistory = (state: Readonly<GameState>, from: CivId, to: CivId) => [
  ...(viewOf(state, from, to)?.attitudeHistory ?? []),
];
export const isUntrustworthy = (state: Readonly<GameState>, holder: CivId, subject: CivId) =>
  (viewOf(state, holder, subject)?.untrustworthyUntil ?? 0) > state.meta.turn;
export const treaties = (state: Readonly<GameState>, a: CivId, b: CivId) => {
  const pair = pairOf(state, a, b);
  return {
    friendship: pair?.friendship ?? null,
    defensivePact: pair?.defensivePact ?? null,
    alliance: pair?.alliance ?? null,
    peaceTreatyUntil: pair?.peaceTreatyUntil ?? null,
  };
};
export const warRecord = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  pairOf(state, a, b)?.war ?? null;
export const cooldowns = (state: Readonly<GameState>, from: CivId, to: CivId) => ({
  ...viewOf(state, from, to)?.cooldowns,
});
export const massingWarned = (state: Readonly<GameState>, from: CivId, to: CivId) =>
  viewOf(state, from, to)?.massingWarned ?? null;

export function closeToVictoryStage(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  const seat = state.civs[civ];
  if (!seat?.alive || seat.kind !== 'major') return 'none';
  const enabled = state.meta.setup.victories;
  if (
    Object.entries(enabled).some(
      ([kind, on]) => on && state.victory.warnings.some((key) => key.startsWith(`${civ}:${kind}:`)),
    )
  )
    return 'imminent';
  const near = (progress: number, goal: number) =>
    goal > 0 && progress * 100 >= goal * rules.constants.DIP!.CLOSE_TO_VICTORY_NEAR_PCT!;
  const techs = (rules.order.tech ?? []).filter((tech) => tech !== 'tech.future_tech');
  const known =
    state.tech.civs[civ]?.known.filter((tech) => tech !== 'tech.future_tech').length ?? 0;
  const policies = state.culture.civs[civ]?.policies.length ?? 0;
  if (
    (enabled.science && near(known, techs.length)) ||
    (enabled.culture &&
      near(policies, Number(rules.records['proj.utopia']?.requiresPolicies ?? 0))) ||
    (enabled.domination &&
      state.meta.setup.players.length >= 4 &&
      state.civs.some(
        ({ id, originalCapital, kind }) =>
          kind === 'major' &&
          id !== civ &&
          originalCapital !== null &&
          state.cities[originalCapital]?.owner === civ,
      ))
  )
    return 'near';
  return 'none';
}

export function shouldCancelTreaty(
  state: Readonly<GameState>,
  rules: Ruleset,
  from: CivId,
  to: CivId,
  kind: 'friendship' | 'defensivePact' | 'alliance',
) {
  const dip = rules.constants.DIP!;
  const threshold = {
    friendship: dip.DOF_KEEP!,
    defensivePact: dip.PACT_KEEP!,
    alliance: dip.ALLIANCE_KEEP!,
  };
  return (
    pairOf(state, from, to)?.[kind]?.noticeBy === null &&
    (attitude(state, rules, from, to)?.total ?? 0) < threshold[kind]
  );
}

export const commonEnemy = (state: Readonly<GameState>, a: CivId, b: CivId, target: CivId) =>
  state.civs[target]?.alive &&
  state.civs[target]?.kind === 'major' &&
  atWar(state, a, target) &&
  atWar(state, b, target);

export function allianceLevel(state: Readonly<GameState>, rules: Ruleset, a: CivId, b: CivId) {
  const alliance = pairOf(state, a, b)?.alliance;
  if (!alliance) return null;
  const { DIP, TRADE } = rules.constants;
  const { level, points, since } = alliance;
  const next =
    level === 1 ? DIP!.ALLIANCE_LEVEL2_POINTS! : level === 2 ? DIP!.ALLIANCE_LEVEL3_POINTS! : null;
  const perTurn = breakdown(
    'T10',
    [
      breakdownPart('BD_DIP_ALLIANCE_BASE', DIP!.ALLIANCE_POINTS_BASE!, 'add'),
      breakdownPart(
        'BD_DIP_ALLIANCE_TRADE',
        routesBetween(state, a, b) ? TRADE!.TRADE_ALLIANCE_POINTS! : 0,
        'add',
      ),
      breakdownPart(
        'BD_DIP_ALLIANCE_SHARED_WAR',
        state.civs.some(({ id }) => commonEnemy(state, a, b, id))
          ? DIP!.ALLIANCE_POINTS_SHARED_WAR!
          : 0,
        'add',
      ),
    ].filter(({ value }) => value !== 0),
  );
  return {
    level,
    points,
    next,
    perTurn,
    turnsToNext:
      next === null
        ? null
        : Math.ceil((next - points) / perTurn.total) + Number(state.meta.turn === since),
  };
}

export function grievances(state: Readonly<GameState>, from: CivId, to: CivId) {
  const parts = isMet(state, from, to) && viewOf(state, from, to)?.grievanceParts;
  return breakdown(
    'T10',
    parts
      ? Object.entries(parts).flatMap(([part, value]) =>
          value ? [breakdownPart(`BD_DIP_GRIEVANCE_${part.toUpperCase()}`, value, 'add')] : [],
        )
      : [],
  );
}

export function grievanceDecay(state: Readonly<GameState>, rules: Ruleset, from: CivId, to: CivId) {
  if (!state.civs[from]?.alive || !state.civs[to]?.alive || !viewOf(state, from, to))
    return { amount: 0, reason: null };
  if (atWar(state, from, to)) return { amount: 0, reason: 'BD_DIP_NO_DECAY_WAR' };
  const capital = state.civs[from]!.originalCapital;
  if (capital !== null && state.cities[capital]?.owner === to)
    return { amount: 0, reason: 'BD_DIP_NO_DECAY_CAPITAL' };
  const era = state.eras.world.slice('era.'.length).toUpperCase();
  return { amount: rules.constants.DIP![`GRIEVANCE_DECAY_${era}`]!, reason: null };
}

function warmonger(state: Readonly<GameState>, rules: Ruleset, viewer: CivId, actor: CivId) {
  const dip = rules.constants.DIP!;
  let points = 0;
  for (const { id, kind, alive } of state.civs) {
    if (
      !alive ||
      kind !== 'major' ||
      id === viewer ||
      id === actor ||
      !isMet(state, viewer, id) ||
      atWar(state, viewer, id) ||
      denouncedEither(state, rules, viewer, id) ||
      pairOf(state, actor, id)?.war?.jointPartners[actor] === viewer
    )
      continue;
    const net = Math.max(
      0,
      (viewOf(state, id, actor)?.grievances ?? 0) - (viewOf(state, actor, id)?.grievances ?? 0),
    );
    points += Math.ceil(net / dip.WARMONGER_DIVISOR!);
  }
  const hate = Number(rules.records[state.civs[viewer]?.leader ?? '']?.warmongerHate ?? 100);
  points = Math.floor((points * hate) / 100);
  if (state.eras.world === 'era.ancient')
    points = Math.floor((points * dip.WARMONGER_ANCIENT_PCT!) / 100);
  return -10 * Math.min(dip.WARMONGER_CAP!, points);
}

function liveValues(state: Readonly<GameState>, rules: Ruleset, from: CivId, to: CivId) {
  const pair = pairOf(state, from, to)!;
  const value = (key: AttitudeModifierId) => Number(rules.attitudeModifiers?.[key]?.value ?? 0);
  const cap = (key: AttitudeModifierId) => Number(rules.attitudeModifiers?.[key]?.cap ?? 0);
  const peers = state.civs.filter(
    ({ id, kind, alive }) =>
      alive && kind === 'major' && id !== from && id !== to && isMet(state, from, id),
  );
  const common = peers.filter(({ id }) => atWar(state, from, id) && atWar(state, to, id)).length;
  const enemyFriends = peers.reduce(
    (points, { id }) =>
      (atWar(state, from, id) || denounced(state, rules, from, id)) && friends(state, to, id)
        ? points - (allied(state, to, id) ? 100 : 50)
        : points,
    0,
  );
  const connects = (a: CivId | undefined, b: CivId | undefined) =>
    (a === from && b === to) || (a === to && b === from);
  const routes = routesBetween(state, from, to);
  const trade = Object.values(state.diplomacy.deals).some(
    ({ origin, a, b, items }) =>
      origin === 'trade' &&
      connects(a, b) &&
      items.some(({ item }) => ['goldPerTurn', 'resource', 'openBorders'].includes(item.kind)),
  );
  const myReligion = stateReligion(state, from);
  const victoryStage = state.civs[from]?.isHuman ? 'none' : closeToVictoryStage(state, rules, to);
  const victoryScale = difficultyRow(state, { rules }).closeToVictoryPct;
  return {
    'attitude.years_of_peace':
      pair.status === 'peace'
        ? Math.min(
            cap('attitude.years_of_peace'),
            10 *
              Math.floor(
                (state.meta.turn - Math.max(pair.met!, pair.lastPeaceTurn ?? pair.met!)) / 5,
              ),
          )
        : 0,
    'attitude.open_borders':
      value('attitude.open_borders') *
      (Number(Boolean(viewOf(state, from, to)?.openBorders)) +
        Number(Boolean(viewOf(state, to, from)?.openBorders))),
    'attitude.trade_routes':
      (rules.constants.TRADE?.TRADE_ATTITUDE_PER_ROUTE ?? 0) *
      Math.min(routes, rules.constants.TRADE?.TRADE_ATTITUDE_MAX_ROUTES ?? 0),
    'attitude.trading_partners': trade ? value('attitude.trading_partners') : 0,
    'attitude.declared_friends': friends(state, from, to) ? value('attitude.declared_friends') : 0,
    'attitude.defensive_pact': pact(state, from, to) ? value('attitude.defensive_pact') : 0,
    'attitude.allied': allied(state, from, to) ? value('attitude.allied') : 0,
    'attitude.common_enemy': Math.min(
      common * value('attitude.common_enemy'),
      cap('attitude.common_enemy'),
    ),
    'attitude.shared_faith':
      myReligion && myReligion === stateReligion(state, to) ? value('attitude.shared_faith') : 0,
    'attitude.at_war': atWar(state, from, to) ? value('attitude.at_war') : 0,
    'attitude.troops_on_border':
      (viewOf(state, from, to)?.troopsOnBorder ?? 0) >= rules.constants.DIP!.TROOPS_BORDER_TURNS!
        ? value('attitude.troops_on_border')
        : 0,
    'attitude.grievances':
      -10 *
      Math.min(
        rules.constants.DIP!.GRIEVANCE_ATTITUDE_CAP!,
        Math.ceil(
          (viewOf(state, from, to)?.grievances ?? 0) /
            rules.constants.DIP!.GRIEVANCE_ATTITUDE_DIVISOR!,
        ),
      ),
    'attitude.warmonger': warmonger(state, rules, from, to),
    'attitude.close_to_victory':
      victoryStage === 'none'
        ? 0
        : Math.trunc(((victoryStage === 'imminent' ? -100 : -50) * victoryScale) / 100),
    'attitude.holds_our_cities': Math.max(
      cap('attitude.holds_our_cities'),
      Object.values(state.cities).reduce(
        (amount, city) =>
          city.founder === from && city.owner === to
            ? amount - (city.id === state.civs[from]?.originalCapital ? 200 : 100)
            : amount,
        0,
      ),
    ),
    'attitude.friends_with_enemy': Math.max(cap('attitude.friends_with_enemy'), enemyFriends),
  } as Partial<Record<AttitudeModifierId, number>>;
}

export function attitude(
  state: Readonly<GameState>,
  rules: Ruleset,
  from: CivId,
  to: CivId,
  options?: Pick<RulesContext<Ruleset>['options'], 'autoplayCiv'>,
) {
  const view = viewOf(state, from, to);
  if (!isMet(state, from, to) || !view) return null;
  const live = liveValues(state, rules, from, to);
  const agenda = agendaStance(state, { rules, options }, from, to);
  const agendaValue =
    agenda.stance === 'liked'
      ? rules.constants.CIV?.AGENDA_LIKED_ATTITUDE
      : rules.constants.CIV?.AGENDA_DISLIKED_ATTITUDE;
  type Line = {
    key: AttitudeModifierId;
    value: number;
    shown: number;
    count: number;
    reason?: string;
    params?: typeof agenda.params;
  };
  const lines = ((rules.order.attitude as readonly AttitudeModifierId[] | undefined) ?? []).flatMap(
    (key): Line[] => {
      const def = rules.attitudeModifiers?.[key];
      if (def?.kind === 'live') {
        if (key === 'attitude.agenda')
          return agenda.reason && agendaValue
            ? [
                {
                  key,
                  value: agendaValue,
                  shown: Math.trunc(agendaValue / 10),
                  count: 1,
                  reason: agenda.reason,
                  params: agenda.params,
                },
              ]
            : [];
        const value = live[key] ?? 0;
        return value ? [{ key, value, shown: Math.trunc(value / 10), count: 1 }] : [];
      }
      const entries = view.modifiers.filter((entry) => entry.key === key);
      if (!entries.length) return [];
      const raw = entries.reduce((sum, entry) => sum + entry.value, 0);
      const limit = typeof def?.cap === 'number' ? Math.abs(def.cap) : Infinity;
      const value = Math.sign(raw) * Math.min(Math.abs(raw), limit);
      const shown =
        def?.stack === 'instance'
          ? Math.sign(raw) *
            Math.min(
              Math.abs(entries.reduce((sum, entry) => sum + Math.trunc(entry.value / 10), 0)),
              Math.trunc(limit / 10),
            )
          : Math.trunc(value / 10);
      return [{ key, value, shown, count: entries.length }];
    },
  );
  const total = Math.max(
    -100,
    Math.min(
      100,
      lines.reduce((sum, line) => sum + line.shown, 0),
    ),
  );
  const bounds = rules.constants.DIP!;
  const band =
    total <= bounds.HOSTILE_MAX!
      ? 'hostile'
      : total <= bounds.UNFRIENDLY_MAX!
        ? 'unfriendly'
        : total < bounds.FRIENDLY_MIN!
          ? 'neutral'
          : total < bounds.CLOSE_MIN!
            ? 'friendly'
            : 'close';
  return { total, band, lines } as const;
}

export function relationship(
  state: Readonly<GameState>,
  rules: Ruleset,
  viewer: CivId,
  other: CivId,
) {
  const pair = pairOf(state, viewer, other);
  if (pair?.met == null) return null;
  const label =
    pair.status === 'war'
      ? 'war'
      : pair.alliance
        ? 'allied'
        : pair.friendship
          ? 'friends'
          : denouncedEither(state, rules, viewer, other)
            ? 'denounced'
            : state.civs[viewer]?.isHuman && !state.civs[other]?.isHuman
              ? (attitude(state, rules, other, viewer)?.band ?? 'peace')
              : 'peace';
  return {
    label,
    allianceLevel: pair.alliance?.level ?? null,
    denouncedBy: [viewer, other].filter((id) =>
      denounced(state, rules, id, id === viewer ? other : viewer),
    ),
    peaceTreatyTurns:
      pair.peaceTreatyUntil === null ? 0 : Math.max(0, pair.peaceTreatyUntil - state.meta.turn),
    defensivePact: pair.defensivePact,
  };
}

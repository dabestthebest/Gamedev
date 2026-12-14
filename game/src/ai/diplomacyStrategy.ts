import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Strategy = ReturnType<View['strategy']>;
type Memory = GameState['ai'][number];
type Proposal = Extract<Command, { type: 'Propose' }>;
type Attempt = (command: Command) => boolean;

export function updateDenial(strategy: Strategy, view: View, memory: Memory) {
  const { rivals, diplomacy, difficulty } = strategy;
  const eligible = rivals.filter(
    (rival) =>
      rival.denial() !== 'none' &&
      (rival.attitude <= diplomacy.UNFRIENDLY_MAX! ||
        (rival.id === memory.numbers.denialTarget && rival.war)),
  );
  const target =
    eligible.find(({ id }) => id === memory.numbers.denialTarget) ??
    eligible
      .filter(({ denialClaims }) => denialClaims < (difficulty?.victoryDenialMax ?? 0))
      .sort(
        (a, b) =>
          Number(b.denial() === 'imminent') - Number(a.denial() === 'imminent') || a.id - b.id,
      )[0];
  delete memory.numbers.denialTarget;
  delete memory.numbers.denialCity;
  if (target) {
    memory.numbers.denialTarget = target.id;
    const city = view.treatyPlanning().denialCity(target.id);
    if (city !== undefined) memory.numbers.denialCity = city;
  }
}

export function planTreaties(
  view: View,
  strategy: Strategy,
  memory: Memory,
  attempt: Attempt,
  declare: Command | undefined,
  budget: number,
) {
  const { civ, turn, diplomacy: dip, rivals } = strategy;
  const t = view.treatyPlanning();
  const { tuning } = t;
  const propose = (to: number, terms: Proposal['terms']) => {
    const command = { type: 'Propose', civ, to, terms } as const;
    if (!budget || !view.keepsPromises(command) || !t.accepts(command) || !attempt(command))
      return false;
    budget--;
    return true;
  };
  const ready = (key: string) => (memory.timers[key] ?? 0) <= turn;
  const emptyPeace: Proposal['terms'] = { kind: 'peace', give: [], take: [] };
  const planned = rivals.find(
    ({ id, war, blocked, attitude, relation }) =>
      id === memory.plannedWar?.target &&
      !war &&
      !blocked &&
      attitude < dip.FRIENDLY_MIN! &&
      !relation.denouncedBy.includes(civ),
  );
  const reserveDenouncement =
    planned &&
    (attempt({ type: 'Denounce', civ, target: planned.id }) ||
      (planned.band !== 'hostile' &&
        !planned.denouncedAt.length &&
        view.memory?.plannedWar?.target !== planned.id));
  for (const rival of rivals) {
    const { id, attitude, war } = rival;
    if (war && ready(`peace.${id}`) && turn >= war.since + dip.MIN_WAR_TURNS!) {
      const score = t.score(id);
      if (
        score <= tuning.PEACE_LOSING_SCORE! ||
        turn >=
          Math.max(war.lastCityChangeTurn, war.lastKillTurn ?? war.since) +
            tuning.STALEMATE_TURNS! ||
        (view.memory?.operation?.target === id && memory.operation?.target !== id) ||
        (memory.numbers[`denialWar.${id}`] && rival.denial() === 'none') ||
        t.wearinessCost() >= dip.PEACE_WW_AMENITIES!
      ) {
        const terms =
          score >= 20 ? t.peace(id, 'want') : score <= -20 ? t.peace(id, 'give') : emptyPeace;
        if (propose(id, terms)) memory.timers[`peace.${id}`] = turn + tuning.PEACE_OFFER_COOLDOWN!;
      }
    }
    if (!war && attitude < dip.FRIENDLY_MIN! && id !== planned?.id && !reserveDenouncement)
      attempt({ type: 'Denounce', civ, target: id });
    if (!war) {
      for (const [kind, keep] of [
        ['friendship', dip.DOF_KEEP!],
        ['defensivePact', dip.PACT_KEEP!],
        ['alliance', dip.ALLIANCE_KEEP!],
      ] as const) {
        if (attitude < keep && t.record(id)[kind]?.noticeBy === null)
          attempt({ type: 'CancelTreaty', civ, target: id, kind });
      }
    }
    const hold = `dofHold.${id}`;
    if (war || attitude < dip.DOF_PROPOSE!) delete memory.numbers[hold];
    else memory.numbers[hold] = Math.min(tuning.DOF_HOLD_TURNS!, (memory.numbers[hold] ?? 0) + 1);
  }
  for (const id of t.directWars) propose(id, emptyPeace);
  let jointWar = false;
  if (declare?.type === 'DeclareWar' && view.keepsPromises(declare)) {
    const { target } = declare;
    jointWar = t.awaitingJointWar(target);
    if (!jointWar)
      for (const { id } of rivals) {
        const key = `jointWar.${id}`;
        if (
          id !== target &&
          ready(key) &&
          t.borders(id, target) &&
          propose(id, { kind: 'jointWar', target, give: [] })
        ) {
          memory.timers[key] = turn + tuning.JOINT_WAR_COOLDOWN!;
          jointWar = true;
          break;
        }
      }
  }
  for (const { id, attitude } of rivals) {
    if (t.war(id)) continue;
    const record = t.record(id);
    const key = `dof.${id}`;
    if (
      !record.friendship &&
      memory.warTarget !== id &&
      !t.untrustworthy(id) &&
      ready(key) &&
      (memory.numbers[`dofHold.${id}`] ?? 0) >= tuning.DOF_HOLD_TURNS! &&
      propose(id, { kind: 'friendship' })
    ) {
      memory.timers[key] = turn + tuning.DOF_COOLDOWN!;
      continue;
    }
    if (record.friendship?.noticeBy !== null) continue;
    if (
      !record.alliance &&
      attitude >= dip.ALLIANCE_PROPOSE! &&
      turn >= record.friendship.since + dip.ALLIANCE_FRIENDSHIP_MIN_TURNS! &&
      propose(id, { kind: 'alliance' })
    )
      continue;
    if (
      !record.defensivePact &&
      attitude >= dip.PACT_PROPOSE! &&
      (memory.posture === 'defend' || rivals.some((r) => r.war || r.power > strategy.power))
    )
      propose(id, { kind: 'defensivePact' });
  }
  return { jointWar, budget };
}

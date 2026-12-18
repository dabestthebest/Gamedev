import type { Command, GameState } from '#rules/api.ts';
import type { strategyView } from './strategyView.ts';

type Memory = GameState['ai'][number];
type View = ReturnType<typeof strategyView>;
type Rival = View['rivals'][number];
type Term = readonly [number, string?];
const hostility = 'AI_REASON_HOSTILITY';
const weakness = 'AI_REASON_WEAKNESS';
const settling = 'AI_REASON_FORWARD_SETTLING';

export function initialMemory(turn: number): Memory {
  return {
    focus: null,
    focusTurn: turn,
    posture: 'peace',
    postureSince: turn,
    postureBeforeDefend: null,
    warTarget: null,
    plannedWar: null,
    operation: null,
    defensiveWars: [],
    motivation: {},
    cityPlans: {},
    settleTargets: [],
    researchTarget: null,
    timers: {},
    numbers: {},
  };
}

const difficulty = (view: View) => {
  if (!view.difficulty) throw new Error(`Missing AI difficulty profile: ${view.difficultyId}`);
  return view.difficulty;
};

function motivationTerms(view: View, memory: Memory, rival: Rival): Term[] {
  const { turn, tuning, power, rivals } = view;
  const { ratioHumanDivisorPct, aiWarMotivation } = difficulty(view);
  const other = rival.power * (rival.isHuman ? ratioHumanDivisorPct : 100);
  const ratio = other > 0 ? (power * 100) / other : power > 0 ? Infinity : 1;
  const ratioValue =
    ratio > 5
      ? 20
      : ratio > 2
        ? 10
        : ratio > 1.4
          ? 4
          : ratio > 1.2
            ? 2
            : ratio >= 0.8
              ? -5
              : ratio >= 0.6
                ? -10
                : ratio >= 0.4
                  ? -20
                  : -40;
  const band = rival.relation.defensivePact
    ? -15
    : rival.relation.label === 'friends'
      ? -10
      : rival.band === 'hostile'
        ? 10
        : rival.band === 'unfriendly'
          ? 5
          : rival.band === 'friendly' || rival.band === 'close'
            ? -5
            : 0;
  const distance = rival.nearby;
  const loyalty = rival.loyalty();
  const denial = memory.numbers.denialTarget === rival.id ? rival.denial() : 'none';
  return [
    [-15],
    [Math.floor((33 * ((memory.numbers['pers.aggression'] ?? 100) - 100) + 50) / 100), hostility],
    [ratioValue, weakness],
    [-20 * rivals.filter(({ id, war }) => id !== rival.id && war).length],
    [
      distance === null
        ? 0
        : distance > 20
          ? -10
          : distance > 14
            ? -8
            : distance > 10
              ? -3
              : distance < 6
                ? 5
                : 0,
      settling,
    ],
    [rival.reachable ? 0 : -50],
    [band, hostility],
    [rival.forwardSettled ? 10 : 0, settling],
    [
      loyalty.some((change) => change >= 0)
        ? 5
        : loyalty.length && loyalty.every((change) => change <= 10 * tuning!.RAZE_LOYALTY_CHANGE!)
          ? -5
          : 0,
      weakness,
    ],
    [rival.reconquest ? 15 : 0, 'AI_REASON_RECONQUEST'],
    [(memory.timers[`refusedDemand.${rival.id}`] ?? 0) > turn ? 5 : 0, hostility],
    [view.uniqueReady ? tuning!.MOT_UNIQUE_WINDOW! : 0, weakness],
    [
      denial === 'imminent'
        ? tuning!.MOT_DENIAL_WARNING!
        : denial === 'near'
          ? tuning!.MOT_DENIAL_CLOSE!
          : 0,
      'AI_REASON_VICTORY_DENIAL',
    ],
    [aiWarMotivation],
  ];
}

function threshold(view: View, rival: Rival) {
  const dip = view.diplomacy;
  return rival.band === 'hostile'
    ? dip.WAR_MOTIVATION_HOSTILE!
    : rival.band === 'unfriendly'
      ? dip.WAR_MOTIVATION_UNFRIENDLY!
      : rival.band === 'neutral'
        ? dip.WAR_MOTIVATION_NEUTRAL!
        : Infinity;
}

export function planPosture(view: View, memory: Memory, debug?: Record<string, unknown>) {
  const { civ, turn, tuning, diplomacy, rivals, defense, freeCity } = view;
  const reasons = new Map<number, string>();
  memory.motivation = {};
  for (const rival of rivals) {
    let largest = 0;
    let reason = hostility;
    let total = 0;
    const terms = motivationTerms(view, memory, rival);
    for (const [value, key] of terms) {
      total += value;
      if (key && value > largest) {
        largest = value;
        reason = key;
      }
    }
    memory.motivation[rival.id] = Math.max(-100, Math.min(100, total));
    reasons.set(rival.id, reason);
    if (debug) debug[rival.id] = { terms, reason };
  }
  if (freeCity) memory.motivation[freeCity.owner] = freeCity.motivation;
  memory.defensiveWars = rivals
    .filter(
      ({ war, id }) =>
        war &&
        (war.aggressor === id || (war.aggressor !== civ && memory.defensiveWars.includes(id))),
    )
    .map(({ id }) => id);
  const change = (posture: Memory['posture']) => {
    memory.posture = posture;
    memory.postureSince = turn;
  };
  const stop = () => {
    change('peace');
    memory.warTarget = null;
    memory.plannedWar = null;
    memory.operation = null;
    memory.numbers['slot.siege'] = 0;
    memory.numbers['slot.line'] = 0;
  };
  if (defense.active && memory.posture !== 'defend') {
    memory.postureBeforeDefend = memory.posture;
    memory.numbers.defendQuiet = 0;
    change('defend');
    return;
  }
  if (memory.posture === 'defend')
    memory.numbers.defendQuiet = defense.quiet ? (memory.numbers.defendQuiet ?? 0) + 1 : 0;
  if (turn < memory.postureSince + tuning!.POSTURE_MIN_TURNS!) return;
  if (memory.posture === 'defend') {
    if (memory.numbers.defendQuiet! >= tuning!.DEFEND_QUIET_TURNS!) {
      change(memory.postureBeforeDefend ?? 'peace');
      memory.postureBeforeDefend = null;
    }
    return;
  }
  const target = rivals.find(({ id }) => id === memory.warTarget);
  const targetingFreeCity = !!freeCity && freeCity.owner === memory.warTarget;
  if (memory.posture === 'buildup') {
    if (target?.war?.jointPartners[civ] != null && memory.numbers.denialTarget === target.id)
      memory.numbers[`denialWar.${target.id}`] = 1;
    if (
      ((target?.war || targetingFreeCity) &&
        (memory.operation?.stage === 'march' || memory.operation?.stage === 'embark')) ||
      (target?.war && target.war.jointPartners[civ] != null)
    )
      change('attack');
    else if (
      (!target && !targetingFreeCity) ||
      (target &&
        ((memory.motivation[target.id] ?? 0) < 0 ||
          threshold(view, target) === Infinity ||
          target.blocked)) ||
      (memory.operation !== null && memory.operation.target !== memory.warTarget) ||
      (turn >= memory.postureSince + tuning!.BUILDUP_MAX_TURNS! && !memory.operation)
    )
      stop();
    return;
  }
  if (memory.posture === 'attack') {
    if ((!target?.war && !targetingFreeCity) || !memory.operation) stop();
    return;
  }
  if (memory.operation) return;
  const candidate = rivals
    .filter(
      (rival) =>
        !rival.war &&
        !rival.blocked &&
        rival.reachable &&
        !rival.promises.some(
          ({ kind, state, until }) =>
            kind === 'promise.no_war' && state === 'active' && turn < until,
        ) &&
        memory.motivation[rival.id]! > threshold(view, rival) &&
        (rival.band === 'hostile' ||
          rival.denouncedAt.length ||
          !rivals.some(
            (other) =>
              other.id !== rival.id && !other.war && other.relation.denouncedBy.includes(civ),
          )),
    )
    .sort((a, b) => memory.motivation[b.id]! - memory.motivation[a.id]! || a.id - b.id)[0];
  if (
    freeCity?.reachable &&
    freeCity.motivation > diplomacy.WAR_MOTIVATION_HOSTILE! &&
    (!candidate ||
      freeCity.motivation > memory.motivation[candidate.id]! ||
      (freeCity.motivation === memory.motivation[candidate.id] && freeCity.owner < candidate.id))
  ) {
    change('buildup');
    memory.warTarget = freeCity.owner;
    memory.plannedWar = null;
    return;
  }
  if (!candidate) return;
  const { id } = candidate;
  change('buildup');
  memory.warTarget = id;
  memory.plannedWar = {
    target: id,
    reason: reasons.get(id)!,
    declareTurn:
      turn +
      Math.max(
        diplomacy.TROOPS_MASSING_LEAD!,
        tuning!.WAR_PLAN_TURNS! - Math.floor(memory.motivation[id]! / 10),
      ),
  };
}

export function warAction(
  view: View,
  memory: Memory,
  previous: Memory | undefined,
  gathered = false,
): Command | undefined {
  const { turn, civ, tuning, diplomacy } = view;
  const plan = memory.plannedWar;
  const rival = view.rivals.find(({ id }) => id === plan?.target);
  if (!rival || !plan || rival.war || rival.blocked || memory.posture !== 'buildup') return;
  if (
    previous?.plannedWar?.target === rival.id &&
    rival.band !== 'hostile' &&
    !rival.denouncedAt.length
  )
    return { type: 'Denounce', civ, target: rival.id };
  const grace = rival.isHuman ? difficulty(view).warGraceTurn : tuning!.AI_WAR_MIN_TURN!;
  if (
    turn < grace ||
    turn < plan.declareTurn ||
    !rival.reachable ||
    (memory.motivation[rival.id] ?? 0) <= threshold(view, rival) ||
    (previous?.motivation[rival.id] ?? 0) <= threshold(view, rival) ||
    rival.warned === null ||
    turn < rival.warned + diplomacy.TROOPS_MASSING_LEAD! ||
    (rival.band !== 'hostile' &&
      !rival.denouncedAt.some((since) => turn >= since + diplomacy.FORMAL_WAR_DENOUNCE_TURNS!)) ||
    memory.operation?.target !== rival.id ||
    (!gathered &&
      memory.operation.stage !== (memory.operation.kind === 'landing' ? 'embark' : 'march'))
  )
    return;
  return { type: 'DeclareWar', civ, target: rival.id };
}

import { int, rngFor } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/api.ts';

type Memory = GameState['ai'][number];
type Focus = NonNullable<Memory['focus']>;
type Profiles = NonNullable<Ruleset['aiProfiles']>;
type Leader = Profiles['leaders'][string];
type Tuning = NonNullable<Ruleset['constants']['AIPLANNING']>;
type Rival = { techs: number; policies: number; power: number; reachable: boolean };

const drawOrder = ['domination', 'science', 'culture'] as const;
const tieOrder = ['science', 'culture', 'domination'] as const;
const traits = ['expansion', 'aggression', 'science', 'builder'] as const;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

export function reviewFocus(
  memory: Memory,
  profile: Leader,
  tuning: Tuning,
  input: {
    seed: string;
    civ: number;
    turn: number;
    forced: boolean;
    techs: number;
    policies: number;
    power: number;
    foreignCapitals: number;
    rivals: readonly Rival[];
  },
  observe?: (scores: Record<Focus, number>) => void,
) {
  const { seed, civ, turn, forced, techs, policies, power, foreignCapitals, rivals } = input;
  const rng = rngFor(seed, 'ai', turn, civ);
  const jitter = tuning.PERS_JITTER_PCT!;
  for (const trait of traits) {
    const key = `pers.${trait}`;
    if (memory.numbers[key] === undefined)
      memory.numbers[key] = clamp(
        Math.floor((profile.aiPersonality[trait] * (100 + int(rng, -jitter, jitter))) / 100),
        tuning.PERSONALITY_MIN!,
        tuning.PERSONALITY_MAX!,
      );
  }
  const current = memory.focus;
  const preference = { ...profile.focusPref };
  const best = (values: Record<Focus, number>) =>
    tieOrder.reduce((a, b) => (values[a] >= values[b] ? a : b));
  if (current === null) {
    if (!forced)
      for (const focus of drawOrder) preference[focus] += int(rng, 0, tuning.FOCUS_JITTER!);
    observe?.(preference);
    memory.focus = best(preference);
    memory.focusTurn = turn;
    if (!forced) memory.timers.focusReview = turn + tuning.FOCUS_REVIEW_TURNS!;
    return;
  }
  if (forced || turn < (memory.timers.focusReview ?? 1 + tuning.FOCUS_REVIEW_TURNS!)) return;
  memory.timers.focusReview = turn + tuning.FOCUS_REVIEW_TURNS!;
  const progress = (key: 'techs' | 'policies', own: number, scale: number) =>
    rivals.length
      ? clamp(
          Math.floor(
            (scale * (own * rivals.length - rivals.reduce((a, r) => a + r[key], 0))) /
              rivals.length,
          ),
          -30,
          30,
        )
      : 0;
  const reachable = rivals.filter((rival) => rival.reachable);
  const weakest = Math.min(...reachable.map((rival) => rival.power));
  const ratio = weakest > 0 ? power / weakest : power > 0 ? Infinity : 1;
  const feasibility = {
    science: turn > 100 && rivals.some((rival) => rival.techs >= techs + 4) ? -40 : 0,
    culture: turn > 100 && rivals.some((rival) => rival.policies >= policies + 4) ? -40 : 0,
    domination: reachable.length ? 0 : -60,
  };
  preference.science += progress('techs', techs, 5) + feasibility.science;
  preference.culture += progress('policies', policies, 8) + feasibility.culture;
  preference.domination +=
    (reachable.length ? (ratio >= 1.5 ? 30 : ratio >= 1.2 ? 15 : ratio >= 0.8 ? 0 : -20) : 0) +
    20 * foreignCapitals +
    feasibility.domination;
  observe?.(preference);
  const next = best(preference);
  if (
    next !== current &&
    preference[next] >= preference[current] + tuning.FOCUS_SWITCH_MARGIN! &&
    (turn <= tuning.FOCUS_LOCK_TURN! || feasibility[current] <= -40)
  ) {
    memory.focus = next;
    memory.focusTurn = turn;
  }
}

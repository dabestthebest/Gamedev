import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { EraId } from '#rules/state/ids.ts';
import { civEra } from '#rules/tech/selectors.ts';
import { ageResult, eraConstant, eraIndex, initialEra, picks, tally, thresholds } from './ages.ts';

export const livingMajors = (state: Readonly<GameState>) =>
  state.civs
    .filter(({ kind, alive }) => kind === 'major' && alive)
    .map(({ id }) => id)
    .sort((a, b) => a - b);

export function eraAudience(state: Readonly<GameState>, civ: number, met: boolean) {
  return {
    tiles: [],
    global: false,
    civs: [
      civ,
      ...(met
        ? state.civs.flatMap(({ id, kind }) =>
            kind === 'major' &&
            id !== civ &&
            state.diplomacy.pairs[`${Math.min(civ, id)}:${Math.max(civ, id)}`]?.met != null
              ? [id]
              : [],
          )
        : []),
    ],
  };
}

export function advanceWorldEra(state: GameState, ctx: RulesContext<Ruleset>) {
  const {
    eras,
    meta: { turn },
  } = state;
  const { rules } = ctx;
  const majors = livingMajors(state);
  const scope = { tiles: [], civs: [], global: true };
  if (eras.countdown) {
    const { era, startsTurn } = eras.countdown;
    if (startsTurn !== turn + 1) return;
    eras.world = era;
    eras.worldSince = startsTurn;
    eras.countdown = null;
    ctx.emit({ type: 'WorldEraStarted', era }, scope);
    for (const civ of majors) {
      const data = (eras.civs[civ] ??= initialEra(rules));
      const { age, carry } = ageResult(rules, data);
      const { score, darkBelow, goldenAt } = data;
      data.ages.push({ era, age, turn: startsTurn, score, darkBelow, goldenAt });
      Object.assign(
        data,
        thresholds(
          rules,
          era,
          age,
          Object.values(state.cities).filter(({ owner }) => owner === civ).length,
        ),
        {
          age,
          carry,
          score: carry,
          dedications: [],
          dedicationChoice: picks(rules, era, age),
          lastTally: data.tally,
          tally: tally(),
          eraOnce: [],
        },
      );
      ctx.emit({ type: 'AgeStarted', civ, age, era }, eraAudience(state, civ, true));
      if (data.dedicationChoice)
        ctx.emit(
          { type: 'DedicationChoiceRequired', civ, count: data.dedicationChoice },
          eraAudience(state, civ, false),
        );
    }
    return;
  }
  const index = eraIndex(rules, eras.world);
  const era = rules.order.era?.find((id) => eraIndex(rules, id) === index + 1) as EraId | undefined;
  if (!era) return;
  const { ERA } = rules.constants;
  const startsTurn = turn + 1 + (ERA?.ERA_COUNTDOWN_TURNS ?? 5);
  const length = startsTurn - eras.worldSince;
  const qualified = majors.filter((civ) => eraIndex(rules, civEra(state, ctx, civ)) > index).length;
  if (
    length >= (eraConstant(rules, eras.world, 'maxTurns') ?? Infinity) ||
    (length >= (eraConstant(rules, eras.world, 'minTurns') ?? Infinity) &&
      qualified >= Math.ceil((majors.length * (ERA?.ERA_QUALIFY_PCT ?? 50)) / 100))
  ) {
    eras.countdown = { era, startsTurn };
    ctx.emit({ type: 'WorldEraCountdown', era, startsTurn }, scope);
  }
}

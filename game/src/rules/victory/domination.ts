import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { VictorySlice } from './slice.ts';

const global = { global: true, civs: [], tiles: [] };

export function resolveEnd(state: GameState, ctx: RulesContext, humanEliminated: boolean) {
  const { victory, meta } = state;
  const majors = state.civs.filter(
    ({ kind, id }) => kind === 'major' && state.map.starts[id] !== undefined,
  );
  const living = majors.filter(({ alive }) => alive);
  const capitals = majors.flatMap(({ originalCapital }) =>
    originalCapital !== null ? [originalCapital] : [],
  );
  const winner =
    meta.phase !== 'ended' &&
    victory.winner === null &&
    !meta.setup.flags.noVictory &&
    meta.setup.victories.domination &&
    (capitals.length >= 2 || living.length === 1)
      ? living.find(
          ({ originalCapital, id }) =>
            originalCapital !== null &&
            capitals.every((capital) => state.cities[capital]?.owner === id),
        )
      : undefined;
  if (winner) recordVictory(state, ctx, winner.id, 'domination');
  if (humanEliminated) {
    meta.phase = 'ended';
    victory.resume = null;
  }
  if (winner || humanEliminated) emitGameEnded(state, ctx, humanEliminated);
}

export function recordVictory(
  state: GameState,
  ctx: RulesContext,
  civ: CivId,
  type: NonNullable<VictorySlice['type']>,
) {
  const { meta, victory } = state;
  if (
    meta.phase === 'ended' ||
    victory.winner !== null ||
    meta.setup.flags.noVictory ||
    !meta.setup.victories[type]
  )
    return false;
  victory.winner = civ;
  victory.type = type;
  victory.turn = meta.turn;
  victory.warnings = [];
  const human = state.civs.find(({ isHuman }) => isHuman);
  const next = state.civs.find(({ alive, kind }) => alive && kind === 'major');
  victory.resume =
    ctx.roundStep === undefined
      ? { phase: meta.phase, activeCiv: meta.activeCiv, nextStep: null }
      : {
          phase: human ? 'player' : 'ai',
          activeCiv: human?.id ?? next?.id ?? civ,
          nextStep: ctx.roundStep + 1,
        };
  meta.phase = 'ended';
  ctx.emit({ type: 'VictoryAchieved', civ, victoryType: type }, global);
  return true;
}

export function emitGameEnded(state: GameState, ctx: RulesContext, humanEliminated = false) {
  const human = state.civs.find(({ isHuman }) => isHuman);
  const { winner, type } = state.victory;
  ctx.emit(
    {
      type: 'GameEnded',
      winner,
      victoryType: type,
      humanResult: !human
        ? 'none'
        : humanEliminated
          ? 'eliminated'
          : winner === human.id
            ? 'victory'
            : 'defeat',
    },
    global,
  );
}

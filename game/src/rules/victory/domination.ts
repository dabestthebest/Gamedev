import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';

const global = { global: true, civs: [], tiles: [] };

export function resolveEnd(state: GameState, ctx: RulesContext, humanEliminated: boolean) {
  const human = state.civs.find(({ isHuman }) => isHuman);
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
  if (winner) {
    victory.winner = winner.id;
    victory.type = 'domination';
    victory.turn = meta.turn;
    victory.warnings = [];
    const phase = meta.phase;
    const step = ctx.roundStep;
    const next = living[0]!;
    victory.resume =
      step === undefined
        ? phase === 'ended'
          ? null
          : { phase, activeCiv: meta.activeCiv, nextStep: null }
        : { phase: human ? 'player' : 'ai', activeCiv: next.id, nextStep: step + 1 };
    meta.phase = 'ended';
    ctx.emit({ type: 'VictoryAchieved', civ: winner.id, victoryType: 'domination' }, global);
  }
  if (humanEliminated) {
    meta.phase = 'ended';
    victory.resume = null;
  }
  if (winner || humanEliminated)
    ctx.emit(
      {
        type: 'GameEnded',
        winner: victory.winner,
        victoryType: victory.type,
        humanResult: !human
          ? 'none'
          : humanEliminated
            ? 'eliminated'
            : winner?.id === human.id
              ? 'victory'
              : 'defeat',
      },
      global,
    );
}

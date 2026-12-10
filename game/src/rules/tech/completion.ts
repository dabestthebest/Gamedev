import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { futureTech, hasCompletedTree, isHalfKnown, techRow } from './selectors.ts';

export function completeTech(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  row: NonNullable<ReturnType<typeof techRow>>,
  cause: Extract<GameEvent, { type: 'TechResearched' }>['cause'],
) {
  const research = state.tech.civs[civ]!;
  const { id: tech, era } = row;
  const firstInEra = !research.known.some((id) => techRow(ctx.rules, id)?.era === era);
  const steelNotYetHalfKnown = tech === 'tech.steel' && !isHalfKnown(state, tech);
  research.known.push(tech);
  const steelBecameHalfKnown = steelNotYetHalfKnown && isHalfKnown(state, tech);
  research.queue = research.queue.filter((id) => !research.known.includes(id));
  if (hasCompletedTree(state, ctx.rules, civ)) research.queue = [futureTech];
  delete research.progress[tech];
  const scope = { tiles: [], civs: [civ], global: false };
  ctx.emit(
    {
      type: 'TechResearched',
      civ,
      tech,
      cause,
      ...(steelBecameHalfKnown ? { steelBecameHalfKnown: true } : {}),
    },
    scope,
  );
  if (firstInEra) ctx.emit({ type: 'CivEraEntered', civ, era }, scope);
  if (tech === 'tech.rocketry') ctx.emit({ type: 'TreeCompleted', civ }, scope);
}

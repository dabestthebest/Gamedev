import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { hasRuleset } from '#rules/culture/effects.ts';
import { civEraIndex } from '#rules/culture/policies.ts';
import { projectSite, victoryProject } from '#rules/districts/projects.ts';
import type { ItemGate, RulesContext } from '#rules/engine/types.ts';
import type { CityId, CivId, ProjectId } from '#rules/state/ids.ts';
import { knowsTech } from '#rules/tech/selectors.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { emitGameEnded, recordVictory } from './domination.ts';

const global = { tiles: [], civs: [], global: true };
const refuse = (reason: string, params = {}) => ({ ok: false as const, reason, params });

export const victoryProjectGate: ItemGate = (state, { rules }, id, item, mode) => {
  if (item.kind !== 'project' || mode === 'purchase' || !hasRuleset(rules)) return null;
  const project = victoryProject(rules, item.id);
  if (!project) return null;
  const city = state.cities[id]!;
  const civ = city.owner;
  const science = project.victory === 'science';
  if (!state.meta.setup.victories[project.victory])
    return refuse(science ? 'ERR_VICTORY_SCIENCE_DISABLED' : 'ERR_POL_UTOPIA_DISABLED');
  if (project.tech && !knowsTech(state, civ, project.tech)) return refuse('ERR_CITY_NOT_BUILDABLE');
  const adopted = state.culture.civs[civ]?.policies.length ?? 0;
  if (adopted < project.requiresPolicies)
    return refuse('ERR_POL_UTOPIA_POLICIES', { adopted, required: project.requiresPolicies });
  if (
    project.requiresEraIndex !== null &&
    civEraIndex(state, rules, civ) < project.requiresEraIndex
  )
    return refuse('ERR_POL_UTOPIA_ERA');
  if (!projectSite(state, rules, city, project, false))
    return refuse(science ? 'ERR_VICTORY_COMPONENT_FACTORY' : 'ERR_POL_UTOPIA_DISTRICT');
  const done = science
    ? state.victory.spaceComponents[civ]?.[item.id] !== undefined
    : !!state.stats[civ]?.['victory.utopia'];
  if (project.oncePerCiv && done)
    return refuse(science ? 'ERR_VICTORY_COMPONENT_DONE' : 'ERR_VICTORY_UTOPIA_DONE');
  if (
    project.onePerCivQueued &&
    Object.values(state.cities).some(
      (other) =>
        other.id !== id &&
        other.owner === civ &&
        other.queue.some((entry) => entry.kind === 'project' && entry.id === item.id),
    )
  )
    return refuse(science ? 'ERR_VICTORY_COMPONENT_QUEUED' : 'ERR_POL_UTOPIA_QUEUED');
  return mode === 'complete' && !projectSite(state, rules, city, project, true) ? 'blocked' : null;
};

export function components(rules: Ruleset) {
  return ((rules.order.proj ?? []) as readonly ProjectId[]).filter(
    (project) => victoryProject(rules, project)?.victory === 'science',
  );
}

export function completeVictoryProject(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: CityId,
  project: ProjectId,
  civ: CivId,
) {
  const row = victoryProject(ctx.rules, project);
  if (!row) return;
  const stats = (state.stats[civ] ??= {});
  if (row.victory === 'science') {
    const held = (state.victory.spaceComponents[civ] ??= {});
    held[project] = city;
    if (!stats['victory.first_component']) {
      stats['victory.first_component'] = 1;
      revealTiles(
        state,
        ctx,
        civ,
        state.map.tiles.map((_, tile) => tile),
      );
    }
    if (!components(ctx.rules).every((id) => held[id] !== undefined)) return;
  } else {
    stats['victory.utopia'] = 1;
  }
  if (recordVictory(state, ctx, civ, row.victory)) emitGameEnded(state, ctx);
}

export function loseComponents(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: CityId,
  civ: CivId,
) {
  const held = state.victory.spaceComponents[civ];
  if (!held) return;
  for (const project of components(ctx.rules)) {
    if (held[project] !== city) continue;
    delete held[project];
    ctx.emit({ type: 'SpaceComponentLost', civ, project, city }, global);
  }
}

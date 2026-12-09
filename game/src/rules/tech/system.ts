import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { completeTech } from './completion.ts';
import {
  availableResearch,
  futureTech,
  hasCompletedTree,
  researchCost,
  techRow,
} from './selectors.ts';

function advanceResearch(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  scratch: { science?: Partial<Record<CivId, number>> },
) {
  for (const { id: civ, alive, kind } of state.civs) {
    const research = state.tech.civs[civ];
    if (!alive || kind !== 'major' || !research) continue;
    const science = Math.max(0, scratch.science?.[civ] ?? 0);
    research.lastScience = science;
    research.lifetime += science;
    if (hasCompletedTree(state, ctx.rules, civ) && research.queue[0] !== futureTech)
      research.queue = [futureTech];
    const tech = research.queue[0];
    const cost = tech === undefined ? undefined : researchCost(state, ctx.rules, civ, tech);
    if (cost === undefined || tech === undefined) {
      research.overflow += science;
      continue;
    }
    const ally =
      tech !== futureTech &&
      state.civs.some(
        ({ id, alive, kind }) =>
          id !== civ &&
          alive &&
          kind === 'major' &&
          state.diplomacy.pairs[`${Math.min(civ, id)}:${Math.max(civ, id)}`]?.alliance?.level ===
            3 &&
          state.tech.civs[id]?.known.includes(tech),
      );
    const progress =
      (research.progress[tech] ?? 0) +
      research.overflow +
      Math.floor((science * (ally ? 110 : 100)) / 100);
    research.overflow = 0;
    if (progress < cost) {
      research.progress[tech] = progress;
      continue;
    }
    const turns = ctx.rules.constants.TECH?.OVERFLOW_TURNS ?? 5;
    research.overflow = Math.min(progress - cost, Math.max(turns * science, cost));
    if (tech === futureTech) {
      delete research.progress[tech];
      research.futureTechs += 1;
      ctx.emit(
        { type: 'FutureTechResearched', civ, count: research.futureTechs },
        { tiles: [], civs: [civ], global: false },
      );
    } else completeTech(state, ctx, civ, techRow(ctx.rules, tech)!, 'research');
  }
}

const system = {
  id: 'tech',
  order: 40,
  commands: {
    SetResearch: {
      validate(state, { civ, queue }, ctx) {
        const research = state.tech.civs[civ];
        if (!research) return { ok: false, reason: 'ERR_RESEARCH_QUEUE', params: {} };
        if (hasCompletedTree(state, ctx.rules, civ))
          return queue.length === 1 && queue[0] === futureTech
            ? { ok: true }
            : { ok: false, reason: 'ERR_RESEARCH_QUEUE', params: {} };
        const known = new Set(research.known);
        for (const tech of queue) {
          const row = techRow(ctx.rules, tech);
          if (!row || tech === futureTech || known.has(tech))
            return { ok: false, reason: 'ERR_RESEARCH_QUEUE', params: { tech } };
          const prerequisite = row.prerequisites.find((id) => !known.has(id));
          if (prerequisite)
            return {
              ok: false,
              reason: 'ERR_RESEARCH_PREREQUISITE',
              params: { tech, prerequisite },
            };
          known.add(tech);
        }
        return { ok: true };
      },
      apply(state, { civ, queue }) {
        state.tech.civs[civ]!.queue = [...queue];
      },
      legal: (state, civ, ctx) =>
        availableResearch(state, ctx.rules, civ)
          .filter((tech) => tech !== futureTech)
          .map((tech) => ({
            type: 'SetResearch',
            civ,
            queue: [tech],
          })),
    },
  },
  reactions: {},
  settle: null,
  invariants: [],
  roundSteps: { research: advanceResearch },
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

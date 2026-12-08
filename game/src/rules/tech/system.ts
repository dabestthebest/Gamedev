import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { availableResearch, researchCost, techRow } from './selectors.ts';

export interface ResearchScratch {
  science?: Partial<Record<CivId, number>>;
}

function advanceResearch(state: GameState, ctx: RulesContext<Ruleset>, scratch: ResearchScratch) {
  for (const { id: civ, alive, kind } of state.civs) {
    const research = state.tech.civs[civ];
    if (!alive || kind !== 'major' || !research) continue;
    const science = Math.max(0, scratch.science?.[civ] ?? 0);
    research.lastScience = science;
    research.lifetime += science;
    const tech = research.queue[0];
    const row = tech === undefined ? undefined : techRow(ctx.rules, tech);
    const cost = tech === undefined ? undefined : researchCost(state, ctx.rules, civ, tech);
    if (!row || cost === undefined || tech === undefined) {
      research.overflow += science;
      continue;
    }
    const ally = state.civs.some(
      ({ id, alive, kind }) =>
        id !== civ &&
        alive &&
        kind === 'major' &&
        state.diplomacy.pairs[`${Math.min(civ, id)}:${Math.max(civ, id)}`]?.alliance?.level === 3 &&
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
    const firstInEra = !research.known.some((id) => techRow(ctx.rules, id)?.era === row.era);
    research.known.push(tech);
    research.queue = research.queue.filter((id) => !research.known.includes(id));
    delete research.progress[tech];
    const turns = ctx.rules.constants.TECH?.OVERFLOW_TURNS ?? 5;
    research.overflow = Math.min(progress - cost, Math.max(turns * science, cost));
    const scope = { tiles: [], civs: [civ], global: false };
    ctx.emit({ type: 'TechResearched', civ, tech, cause: 'research' }, scope);
    if (firstInEra) ctx.emit({ type: 'CivEraEntered', civ, era: row.era }, scope);
    if (tech === 'tech.rocketry') ctx.emit({ type: 'TreeCompleted', civ }, scope);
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
        const known = new Set(research.known);
        for (const tech of queue) {
          const row = techRow(ctx.rules, tech);
          if (!row || known.has(tech))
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
        availableResearch(state, ctx.rules, civ).map((tech) => ({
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

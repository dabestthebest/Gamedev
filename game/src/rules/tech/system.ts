import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { completeTech } from './completion.ts';
import { boostTech } from './eurekas.ts';
import { grantFreeTechs } from './freeTech.ts';
import { applyGreatPersonResearch } from './greatPersonResearch.ts';
import {
  availableResearch,
  eurekaPool,
  futureTech,
  hasCompletedTree,
  researchCost,
  techRow,
} from './selectors.ts';
import { evaluateEurekas } from './triggers.ts';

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
      Math.floor(
        (science * (100 + (ally ? ctx.rules.constants.DIP!.ALLIANCE_RESEARCH_PCT! : 0))) / 100,
      );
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
  reactions: {
    EffectGranted(state, { target, effect, source }, ctx) {
      if (source.kind === 'greatPerson') applyGreatPersonResearch(state, ctx, target, effect);
      const { kind, eras } = effect.params;
      if (
        source.kind === 'wonder' &&
        target.kind === 'civ' &&
        effect.kind === 'grant' &&
        kind === 'eurekas' &&
        Array.isArray(eras) &&
        state.tech.civs[target.civ]
      ) {
        for (const row of eurekaPool(state, ctx.rules, target.civ, (era) => eras.includes(era)))
          boostTech(state, ctx, target.civ, row, 'wonder');
      }
      if (
        target.kind === 'civ' &&
        effect.kind === 'science' &&
        source.kind === 'system' &&
        source.id === 'pillage'
      ) {
        const research = state.tech.civs[target.civ];
        const amount = effect.params.amount;
        if (research && typeof amount === 'number') research.overflow += amount;
      }
      const count = effect.params.freeTech;
      if (
        target.kind === 'civ' &&
        effect.kind === 'grant' &&
        typeof count === 'number' &&
        Number.isSafeInteger(count) &&
        count > 0
      )
        grantFreeTechs(state, ctx, target.civ, count);
    },
    CityFounded: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    NaturalWonderDiscovered: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    CivsMet(state, event, ctx) {
      for (const civ of [event.a, event.b].sort((a, b) => a - b))
        evaluateEurekas(state, ctx, civ, event);
    },
    CityStateMet: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    ImprovementBuilt: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    CombatResolved(state, event, ctx) {
      const { attacker, defender } = event;
      if (attacker.kind !== 'unit' || defender.kind !== 'unit') return;
      for (const civ of [attacker.civ, defender.civ].sort((a, b) => a - b))
        evaluateEurekas(state, ctx, civ, event);
    },
    TradeRouteStarted: (state, event, ctx) => evaluateEurekas(state, ctx, event.owner, event),
    WonderCompleted: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    BuildingCompleted(state, event, ctx) {
      const city = state.cities[event.city];
      if (city) evaluateEurekas(state, ctx, city.owner, event);
    },
    DistrictCompleted(state, event, ctx) {
      const city = state.cities[event.city];
      if (city) evaluateEurekas(state, ctx, city.owner, event);
    },
    UnitCreated: (state, event, ctx) => evaluateEurekas(state, ctx, event.owner, event),
    ReligionFounded: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    GreatPersonRecruited: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    PolicyAdopted: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    TilesRevealed: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    TreatySigned(state, event, ctx) {
      for (const civ of [event.a, event.b].sort((a, b) => a - b))
        evaluateEurekas(state, ctx, civ, event);
    },
    TechResearched: (state, event, ctx) => evaluateEurekas(state, ctx, event.civ, event),
    CityTransferred: (state, event, ctx) => evaluateEurekas(state, ctx, event.to, event),
  },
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

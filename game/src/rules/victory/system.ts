import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { victoryProject } from '#rules/districts/projects.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { resolveEnd } from './domination.ts';
import { difficultyEffects } from './effects.ts';
import { checkElimination } from './elimination.ts';
import { mark, recordHistory } from './history.ts';
import { testWarnings } from './progress.ts';
import { completeVictoryProject, loseComponents, victoryProjectGate } from './projects.ts';

const system = {
  id: 'victory',
  order: 220,
  commands: {},
  roundSteps: {
    victory(state: GameState, ctx: RulesContext<Ruleset>) {
      let humanEliminated = false;
      for (const { id, isHuman } of state.civs)
        humanEliminated = (checkElimination(state, ctx, id, null) && isHuman) || humanEliminated;
      resolveEnd(state, ctx, humanEliminated);
      testWarnings(state, ctx);
    },
    history(state: GameState, ctx: RulesContext<Ruleset>) {
      recordHistory(state, ctx);
    },
  },
  reactions: {
    ProjectCompleted(state, { city, project, civ }, ctx) {
      if (victoryProject(ctx.rules, project))
        mark(state, 'project', civ, null, state.cities[city]?.tile ?? null, project);
      completeVictoryProject(state, ctx, city, project, civ);
      testWarnings(state, ctx);
    },
    CityTransferred(state, { city, from, to, how }, ctx) {
      mark(state, 'cityTransferred', to, from, state.cities[city]?.tile ?? null, how);
      loseComponents(state, ctx, city, from);
      const eliminated = checkElimination(state, ctx, from, to);
      resolveEnd(state, ctx, eliminated && !!state.civs[from]?.isHuman);
      testWarnings(state, ctx);
    },
    ProjectStarted: testWarningsOnEvent,
    PolicyAdopted: testWarningsOnEvent,
    TreeCompleted: testWarningsOnEvent,
    SpaceComponentLost: testWarningsOnEvent,
    CityFounded(state, { civ, city, tile }) {
      mark(state, 'cityFounded', civ, null, tile, city);
    },
    CityRazed(state, { civ, city, tile }) {
      mark(state, 'cityRazed', civ, null, tile, city);
    },
    WonderCompleted(state, { civ, wonder, tile }) {
      mark(state, 'wonder', civ, null, tile, wonder);
    },
    WarDeclared(state, { aggressor, target, casusBelli }) {
      if (state.civs[aggressor]?.kind === 'major' && state.civs[target]?.kind === 'major')
        mark(state, 'war', aggressor, target, null, casusBelli);
    },
    PeaceMade(state, { a, b }) {
      if (state.civs[a]?.kind === 'major' && state.civs[b]?.kind === 'major')
        mark(state, 'peace', a, b);
    },
    ReligionFounded(state, { civ, religion, holyCity }) {
      mark(state, 'religion', civ, null, state.cities[holyCity]?.tile ?? null, religion);
    },
    GreatPersonRecruited(state, { civ, person }) {
      mark(state, 'greatPerson', civ, null, null, person);
    },
    WorldEraStarted(state, { era }) {
      mark(state, 'era', null, null, null, era);
    },
    CivEliminated(state, { civ, by }) {
      mark(state, 'eliminated', civ, by);
    },
    VictoryAchieved(state, { civ, victoryType }) {
      mark(state, 'victory', civ, null, null, victoryType);
    },
    CityRemoved(state, { owner }, ctx) {
      if (checkElimination(state, ctx, owner, null))
        resolveEnd(state, ctx, !!state.civs[owner]?.isHuman);
    },
    UnitRemoved(state, { owner, by, unitType }, ctx) {
      if (checkElimination(state, ctx, owner, unitType === 'unit.settler' ? by : null))
        resolveEnd(state, ctx, !!state.civs[owner]?.isHuman);
    },
    UnitCaptured(state, { unit, from, to }, ctx) {
      if (
        checkElimination(state, ctx, from, state.units[unit]?.type === 'unit.settler' ? to : null)
      )
        resolveEnd(state, ctx, !!state.civs[from]?.isHuman);
    },
    MomentEarned(state, { turn, civ, era, moment, score, tile, subject }) {
      state.history.moments.push({ turn, civ, era, moment, score, tile, subject });
    },
  },
  settle: null,
  invariants: [],
  itemGates: [victoryProjectGate],
  effectProviders: [difficultyEffects],
  blockers: null,
  init(state: GameState, ctx: RulesContext<Ruleset>) {
    for (const { id, owner, tile } of Object.values(state.cities)) {
      if (state.civs[owner]?.kind === 'cityState')
        mark(state, 'cityFounded', owner, null, tile, id, 0);
    }
    recordHistory(state, ctx, 0);
  },
} satisfies EngineSystem<Ruleset> & {
  init: (state: GameState, ctx: RulesContext<Ruleset>) => void;
  roundSteps: object;
  itemGates: [typeof victoryProjectGate];
  effectProviders: [typeof difficultyEffects];
  blockers: null;
};

function testWarningsOnEvent(state: GameState, _event: unknown, ctx: RulesContext<Ruleset>) {
  testWarnings(state, ctx);
}

export default system;

import { seedRng } from '#core/rng.ts';
import type { TileIndex } from '#core/types.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { EngineSystem, Refusal, RulesContext, Validation } from '#rules/engine/types.ts';
import type { CivId, CivTypeId, NaturalWonderId } from '#rules/state/ids.ts';
import type { Civ, CoreState, GameSetup, GameSetupInput, MapState } from '#rules/state/types.ts';

export interface MapGenLog {
  landAttempts: number;
  landMaps: number;
  placementAttempts: number;
  fallback: boolean;
  failedChecks: string[];
  relaxedStartDistance: number | null;
  nwSpacingRelaxed: number;
  shortfalls: Record<string, number>;
}
export interface MapGenResult {
  map: MapState;
  cityStateSites: TileIndex[];
  naturalWonders: Record<NaturalWonderId, TileIndex[]>;
  villages: TileIndex[];
  log: MapGenLog;
}
type Slices = Omit<GameState, keyof CoreState<GameEvent>>;
export interface SetupHooks<R> {
  validateSetup(input: GameSetupInput, rules: R): Validation;
  resolveSetup(input: GameSetupInput, rules: R): GameSetup;
  createMajors(setup: GameSetup, rules: R): (Civ & { civType: CivTypeId })[];
  generateMap(
    setup: GameSetup,
    majors: { civ: CivId; civType: CivTypeId }[],
    rules: R,
  ): MapGenResult;
  addMinorCivs(state: GameState, gen: MapGenResult, rules: R): void;
  createSlices(core: CoreState<GameEvent>, rules: R): Slices;
  addStartingUnits(state: GameState, ctx: RulesContext<R>): void;
  initialVisibility(state: GameState, ctx: RulesContext<R>): void;
  systems: readonly (EngineSystem<R> & {
    init?: ((state: GameState, ctx: RulesContext<R>, gen: MapGenResult) => void) | null;
  })[];
  schemaVersion: number;
  rulesetVersion: string;
  rulesetHash: string;
  reactionDepthMax: number;
}

export class SetupError extends Error {
  readonly failure: Refusal;

  constructor(failure: Refusal) {
    super(failure.reason);
    this.name = 'SetupError';
    this.failure = failure;
  }
}

export function composeGame<R>(input: GameSetupInput, ctx: RulesContext<R>, hooks: SetupHooks<R>) {
  const rules = ctx.rules;
  const validation = hooks.validateSetup(input, rules);
  if (!validation.ok) throw new SetupError(validation);
  const setup = hooks.resolveSetup(input, rules);
  const majors = hooks.createMajors(setup, rules);
  const gen = hooks.generateMap(
    setup,
    majors.map(({ id: civ, civType }) => ({ civ, civType })),
    rules,
  );
  const { seed } = setup;
  const core: CoreState<GameEvent> = {
    meta: {
      schemaVersion: hooks.schemaVersion,
      rulesetVersion: hooks.rulesetVersion,
      rulesetHash: hooks.rulesetHash,
      setup,
      turn: 1,
      phase: setup.players.some(({ human }) => human) ? 'player' : 'ai',
      activeCiv: 0,
      nextId: 1,
      rng: {
        combat: seedRng(seed, 'combat'),
        barbarians: seedRng(seed, 'barbarians'),
        cityStates: seedRng(seed, 'cityStates'),
        greatPeople: seedRng(seed, 'greatPeople'),
        general: seedRng(seed, 'general'),
      },
    },
    map: gen.map,
    civs: majors,
    cities: {},
    units: {},
    stats: {},
    log: { entries: [], nextSeq: 0 },
  };
  const state = { ...core, ...hooks.createSlices(core, rules) };
  const seenBy = majors.map(({ id }) => id);
  hooks.addMinorCivs(state, gen, rules);
  const systems = [...hooks.systems].sort((a, b) => a.order - b.order);
  transact(
    state,
    ctx,
    systems,
    (active) => {
      hooks.addStartingUnits(state, active);
      for (const system of systems) system.init?.(state, active, gen);
    },
    { logged: new Set(), depthMax: hooks.reactionDepthMax, deliver: false },
  );
  hooks.initialVisibility(state, ctx);
  state.log.entries.push({ type: 'GameCreated', seq: 0, turn: 1, seenBy, seed });
  state.log.nextSeq = 1;
  return { state, mapLog: gen.log };
}

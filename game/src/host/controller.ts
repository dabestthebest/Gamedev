import type { Ruleset } from '#data/ruleset.ts';
import {
  applyCommand,
  cityYields,
  createContext,
  createGame,
  endGameSummary,
  fogState,
  hashState,
  legalCommands,
  predict,
  rebuildVisibility,
  routeDiagnostics,
  routeOptions,
  tradeCapacity,
  tradeCapacityBreakdown,
  validateCommand,
  visibleTiles,
  villageOfferPreview,
} from '#rules/api.ts';
import type { Command, GameEvent, GameSetupInput, GameState } from '#rules/api.ts';
import { planAutomation as defaultAutomation, planBatch, suggestLayout } from './syncAIHost.ts';
import { decodeSave } from './persistence/codec.ts';
import { hallOfFameRecord } from './persistence/hallOfFame.ts';
import type { AIBatch, AIDebugInfo, AIHost } from './workerProtocol.ts';

type AutomationPlanner = (
  state: GameState,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  rng: GameState['meta']['rng']['general'],
) => readonly Command[];

export function createController(
  setup: GameSetupInput,
  rules: Ruleset,
  ai?: AIHost,
  planAutomation: AutomationPlanner = defaultAutomation,
  debug = false,
) {
  const normalOptions = { checkInvariants: true, allowDebug: false };
  const newContext = () => createContext(rules, normalOptions);
  let ctx = newContext();
  let { state } = createGame(setup, ctx);
  let human = state.civs.find((civ) => civ.isHuman)?.id ?? 0;
  let replaySetup = structuredClone(state.meta.setup);
  let replayBase: Readonly<typeof state> | null = null;
  let commands: Command[] = [];
  let autoplayTurns: { at: number; hash: string }[] = [];
  const debugBatches = new Map<number, AIDebugInfo>();
  let checkpoints: { command: number; turn: number; hash: string }[] = [];
  let previous: typeof state | null = null;
  const undoBlocked = new Set([
    'TilesRevealed',
    'CombatResolved',
    'UnitCaptured',
    'UnitRemoved',
    'VillageEntered',
    'CivsMet',
    'CityStateMet',
    'NaturalWonderDiscovered',
  ]);
  const errors: string[] = [];
  let busy = false;
  const blocked = () => ({ ok: false, reason: 'ERR_TURN_AI_IN_PROGRESS', params: {} }) as const;
  function applyBatch(batch: AIBatch, autoplayCiv?: number): GameEvent[] | null {
    if (batch.civ !== state.meta.activeCiv || !batch.commands.length) return null;
    const copy = structuredClone(state);
    const copyCtx = createContext(rules, { ...ctx.options, autoplayCiv });
    rebuildVisibility(copy, copyCtx);
    const events: GameEvent[] = [];
    for (const command of batch.commands) {
      if (command.civ !== batch.civ) return null;
      const result = applyCommand(copy, command, copyCtx);
      if (!result.ok) return null;
      events.push(...result.events);
    }
    if (copy.meta.phase !== 'ended' && batch.commands.at(-1)?.type !== 'EndTurn') return null;
    if (hashState(copy) !== batch.hashAfter) return null;
    state = copy;
    ctx = autoplayCiv === undefined ? copyCtx : { ...copyCtx, options: normalOptions };
    const ending = batch.commands.at(-1);
    if (autoplayCiv !== undefined && ending?.type === 'EndTurn' && ending.force)
      errors.push(`aiBlockerUnresolved: civ ${autoplayCiv} forced EndTurn`);
    if (debug && batch.debug?.civ === batch.civ) debugBatches.set(batch.civ, batch.debug);
    return events;
  }
  function syncBatch(autoplayCiv?: number) {
    const events = applyBatch(planBatch(state, rules, autoplayCiv, debug), autoplayCiv);
    if (!events) throw new Error('Synchronous AI divergence');
    return events;
  }
  const needsAI = () => state.meta.phase === 'ai' && state.meta.activeCiv !== human;
  async function workerBatch(autoplayCiv?: number) {
    if (ai) {
      try {
        const events = applyBatch(await ai.plan(state, autoplayCiv), autoplayCiv);
        if (events) return events;
        errors.push(`divergence: AI batch for civ ${state.meta.activeCiv}`);
      } catch (error) {
        errors.push(String(error));
      }
      ai.dispose();
      ai = undefined;
    }
    return syncBatch(autoplayCiv);
  }
  function applyHuman(command: Command) {
    const snapshot = command.type === 'MoveUnit' ? structuredClone(state) : null;
    const result = applyCommand(state, command, ctx);
    if (result.ok) {
      commands.push(structuredClone(command));
      previous =
        snapshot &&
        !result.events.some(({ type }) => undoBlocked.has(type)) &&
        hashState(snapshot.meta.rng) === hashState(state.meta.rng)
          ? snapshot
          : null;
    }
    return result;
  }
  function checkpoint() {
    checkpoints.push({ command: commands.length, turn: state.meta.turn, hash: hashState(state) });
  }
  function dispatchHuman(command: Command) {
    if (
      command.type !== 'EndTurn' ||
      command.civ !== human ||
      state.meta.phase !== 'player' ||
      state.meta.activeCiv !== human ||
      !Object.values(state.units).some(
        ({ owner, order }) =>
          owner === human && (order?.kind === 'explore' || order?.kind === 'automate'),
      )
    )
      return applyHuman(command);

    const copy = structuredClone(state);
    const planningContext = newContext();
    rebuildVisibility(copy, planningContext);
    const events: GameEvent[] = [];
    for (const action of planAutomation(copy, human, planningContext, copy.meta.rng.general)) {
      if (action.civ !== human || action.type === 'EndTurn') continue;
      const result = applyHuman(action);
      if (result.ok) events.push(...result.events);
    }
    const result = applyHuman(command);
    if (!events.length) return result;
    return result.ok ? { ...result, events: [...events, ...result.events] } : { ...result, events };
  }
  return {
    get human() {
      return human;
    },
    errors,
    debugInfo: () => structuredClone(Array.from(debugBatches.values())),
    get state(): Readonly<typeof state> {
      return state;
    },
    hallOfFame(meta: Parameters<typeof hallOfFameRecord>[2] & { playSeconds: number }) {
      const { playSeconds, ...identity } = meta;
      return hallOfFameRecord(state, endGameSummary(state, ctx, playSeconds), identity);
    },
    fog: (tile: number) => fogState(state, ctx, human, tile),
    visibleTiles: () => visibleTiles(ctx, human),
    cityYields: (id: number) => cityYields(state, ctx, state.cities[id]!),
    tradeCapacity: () => tradeCapacity(state, ctx, human),
    tradeCapacityBreakdown: () => tradeCapacityBreakdown(state, ctx, human),
    routeDiagnostics: (trader: number, activeOnly?: boolean) =>
      routeDiagnostics(state, ctx, human, trader, activeOnly),
    routeOptions: (trader: number) => routeOptions(state, ctx, human, trader),
    validate: (command: Command) => validateCommand(state, command, ctx),
    suggestLayout: (id: number) => suggestLayout(state, rules, human, id),
    predict: (command: Parameters<typeof predict>[2]) => predict(state, ctx, command),
    villageOfferPreview: (reward: Parameters<typeof villageOfferPreview>[3]) =>
      villageOfferPreview(state, ctx, human, reward),
    legal: () => (busy ? [] : legalCommands(state, human, ctx)),
    dispatch(command: Command) {
      if (busy) return blocked();
      const result = dispatchHuman(command);
      if (!result.ok || (command.type !== 'EndTurn' && command.type !== 'ContinueAfterVictory'))
        return result;
      while (needsAI()) result.events.push(...syncBatch());
      checkpoint();
      return result;
    },
    async dispatchAsync(command: Command) {
      if (busy) return blocked();
      const result = dispatchHuman(command);
      if (!result.ok || (command.type !== 'EndTurn' && command.type !== 'ContinueAfterVictory'))
        return result;
      busy = true;
      try {
        while (needsAI()) result.events.push(...(await workerBatch()));
      } finally {
        busy = false;
      }
      checkpoint();
      return result;
    },
    async autoplay(rounds: number, afterRound?: (events: GameEvent[]) => void) {
      if (!debug) throw new Error('Autoplay is disabled');
      if (busy) throw new Error('ERR_TURN_AI_IN_PROGRESS');
      if (!Number.isSafeInteger(rounds) || rounds < 0) throw new RangeError('Invalid round count');
      busy = true;
      const events: GameEvent[] = [];
      try {
        for (let i = 0; i < rounds && state.meta.phase !== 'ended'; i++) {
          if (state.meta.phase !== 'player' || state.meta.activeCiv !== human)
            throw new Error('Autoplay requires the active human seat');
          const roundEvents = await workerBatch(human);
          previous = null;
          while (needsAI()) roundEvents.push(...(await workerBatch()));
          autoplayTurns.push({ at: commands.length, hash: hashState(state) });
          events.push(...roundEvents);
          afterRound?.(roundEvents);
        }
      } finally {
        busy = false;
      }
      return events;
    },
    dispose() {
      ai?.dispose();
    },
    async load(bytes: Uint8Array) {
      if (busy) throw new Error('ERR_TURN_AI_IN_PROGRESS');
      busy = true;
      try {
        const save = await decodeSave(bytes, rules);
        const loaded = structuredClone(save.state);
        loaded.meta.rulesetVersion = rules.version;
        loaded.meta.rulesetHash = rules.hash;
        const loadedContext = newContext();
        rebuildVisibility(loaded, loadedContext);
        state = loaded;
        ctx = loadedContext;
        human = state.civs.find((civ) => civ.isHuman)?.id ?? 0;
        replaySetup = structuredClone(state.meta.setup);
        commands = [];
        autoplayTurns = [];
        debugBatches.clear();
        checkpoints = [];
        previous = null;
        while (needsAI()) syncBatch();
        replayBase = structuredClone(state);
        return save;
      } finally {
        busy = false;
      }
    },
    commandLog(buildId: string) {
      return structuredClone({
        setup: replaySetup,
        rulesetHash: rules.hash,
        buildId,
        commands,
        checkpoints,
        base: replayBase,
        ...(autoplayTurns.length ? { autoplayTurns } : {}),
      });
    },
    undo() {
      if (busy || !previous) return false;
      state = previous;
      previous = null;
      commands.pop();
      rebuildVisibility(state, ctx);
      return true;
    },
  };
}

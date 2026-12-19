import { lstat, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Ruleset } from '#data/ruleset.ts';
import { createSave } from '#host/persistence/save.ts';
import { MemorySaveStore } from '#host/persistence/store.ts';
import { createContext, createGame, hashState, supplyStatus } from '#rules/api.ts';
import type { Command, GameEvent, GameSetup, GameState } from '#rules/api.ts';
import { startSiteScore } from '#rules/setup.ts';
import { playRounds } from '../lib/drive.ts';
import { empire, landSites, majorObservation, observeEvents } from './observations.ts';
import { buildProbes } from './probes.ts';
import { simulationSetup } from './setup.ts';
import type { SetupOptions } from './setup.ts';
import { siegeTracker } from './siege.ts';
import { siteProgressWatch } from './site-progress.ts';
import { watchSnapshot } from './watch-snapshot.ts';
import { economicWatch } from './watch-economy.ts';
import { captureRetention } from './capture-retention.ts';
import { settlementWatch } from './settlement-watch.ts';
import { warWatch } from './war-watch.ts';
import { religionWatch } from './religion-watch.ts';
import { cityStateWatch } from './city-state-watch.ts';
import { earlyProductionWatch } from './early-production.ts';
import { agendaWatch } from './agenda-watch.ts';

export type GameOptions = SetupOptions & {
  maxTurns: number;
  checkInvariants: 'off' | 'round' | 'command';
  saveEvery?: number | undefined;
};

const samples = new Set([50, 100, 150, 200]);
async function writeSnapshot(directory: string, stem: string, bytes: Uint8Array) {
  for (let copy = 0; ; copy++) {
    const path = join(directory, `${stem}${copy ? '-' + copy : ''}.json.gz`);
    try {
      await writeFile(path, bytes, { flag: 'wx' });
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || !(await lstat(path)).isFile())
        throw error;
    }
  }
}

export async function runGame(
  rules: Ruleset,
  options: GameOptions,
  g: number,
  buildId: string,
  artifacts: string,
  overrides: readonly unknown[] = [],
) {
  const ctx = createContext(rules, {
    checkInvariants: options.checkInvariants === 'command',
    allowDebug: false,
  });
  const religionRevolts: { civ: number; tipped: boolean }[] = [];
  ctx.observeRevolt = (civ, tipped) => religionRevolts.push({ civ, tipped });
  const wars = warWatch();
  ctx.observeWar = wars.observe;
  const religiousWatches = religionWatch(ctx);
  const cityStateWatches = cityStateWatch(ctx);
  const earlyProduction = earlyProductionWatch(ctx);
  const agendas = agendaWatch(ctx);
  const diplomacyDecisions = {
    forcedWhitePeace: [] as { a: number; b: number }[],
    denouncements: [] as { civ: number; origin: 'hostile' | 'attitudeDrop' | 'plannedWar' }[],
  };
  ctx.observeDenouncement = (civ, origin) => diplomacyDecisions.denouncements.push({ civ, origin });
  ctx.observeForcedWhitePeace = (a, b) => diplomacyDecisions.forcedWhitePeace.push({ a, b });
  const namedEurekas = { attempts: 0, fallbacks: 0 };
  ctx.observeNamedEureka = (fallback) => {
    namedEurekas.attempts++;
    if (fallback) namedEurekas.fallbacks++;
  };
  const supply: { turn: number; civ: number; gated: number; unsupplied: number }[] = [];
  let setup: GameSetup | null = null;
  let state: GameState | undefined;
  const siteProgress = siteProgressWatch();
  ctx.observeSiteProgress = (civ, kind, source, amount) => {
    if (state?.civs[civ]?.kind === 'major')
      siteProgress.record(state.ai[civ]?.focus ?? null, kind, source, amount);
  };
  let firstWar: number | null = null;
  let firstNavigation: number | null = null;
  let mainlandBCity: boolean | null = null;
  let mainlandB = 0;
  const settlements = settlementWatch();
  let firstVillage: number | null = null;
  let victoryFocus: GameState['ai'][number]['focus'] = null;
  const captures: number[] = [];
  const siege = siegeTracker();
  const economy = economicWatch();
  const retention = captureRetention(rules);
  const observers: ReturnType<typeof majorObservation>[] = [];
  const probes: ReturnType<typeof buildProbes>[] = [];
  const freeSites: ReturnType<typeof landSites>[] = [];
  let error: {
    g: number;
    seed: string;
    turn: number;
    civ: number;
    message: string;
    stack: string;
  } | null = null;
  const commands: Command[] = [];
  const collectedEvents: GameEvent[] = [];
  const watch: ReturnType<typeof watchSnapshot>[] = [];
  const checkpoints: { command: number; turn: number; hash: string }[] = [];
  const majors: {
    civ: number;
    civilization: GameSetup['players'][number]['civType'];
    focus: { focus: GameState['ai'][number]['focus']; focusTurn: number }[];
    eliminatedTurn: number | null;
    siteValue: number;
    metrics: ReturnType<typeof majorObservation>['data'];
    probes: ReturnType<typeof buildProbes>['values'];
    samples: Record<number, ReturnType<typeof empire>>;
  }[] = [];
  const plans: number[] = [];
  const performanceSamples = {
    cityState: [] as number[],
    minor: [] as number[],
    round: [] as number[],
    phase: [] as number[],
  };
  let roundStarted = 0;
  let phaseMs = 0;
  let minorMs: number | undefined;
  if (options.gate === 'nightly' || options.gate === 'calibration')
    ctx.observeRoundTiming = (phase) => {
      if (phase === 'start') roundStarted = performance.now();
      else performanceSamples.round.push(performance.now() - roundStarted);
    };
  const settlers = new Map<number, { tile: number; count: number }>();
  const idle = new Set<number>();
  const gateMetrics = {
    settlersBuilt: 0,
    pantheonTurns: [] as number[],
    policiesAtCulture20: [] as number[],
    emptyMainlandB: false,
  };
  const started = performance.now();
  const store = new MemorySaveStore();
  try {
    setup = simulationSetup(rules, options, g);
    const created = createGame(setup, ctx);
    state = created.state;
    const { starts, tiles } = state.map;
    const secondary = created.mapLog.mainlandB ?? 0;
    mainlandB =
      setup.mapType === 'maptype.continents' &&
      starts.every((tile) => tiles[tile]!.landmass !== secondary)
        ? secondary
        : 0;
    gateMetrics.emptyMainlandB = mainlandB !== 0;
    for (const [civ, { civType }] of setup.players.entries()) {
      const observation = majorObservation();
      const probe = buildProbes(rules);
      observers.push(observation);
      probes.push(probe);
      freeSites.push(landSites(state, rules, civ));
      majors.push({
        civ,
        civilization: civType,
        focus: [],
        eliminatedTurn: null,
        siteValue: startSiteScore(state.map, rules, state.map.starts[civ]!),
        metrics: observation.data,
        probes: probe.values,
        samples: {},
      });
    }
    await playRounds(state, ctx, {
      maxTurn: options.maxTurns,
      checkRound: options.checkInvariants !== 'off',
      beforeRound: (current) => economy.round(current, ctx),
      ...(ctx.observeRoundTiming
        ? {
            onApply(ms: number, ended: boolean) {
              phaseMs += ms;
              if (ended) {
                performanceSamples.phase.push(phaseMs);
                phaseMs = 0;
                if (minorMs !== undefined) performanceSamples.minor.push(minorMs);
                minorMs = undefined;
              }
            },
          }
        : {}),
      onPlan: (civ, milliseconds, plannedCommands, turn, roundMs) => {
        if (civ < majors.length) plans.push(milliseconds);
        else if (ctx.observeRoundTiming && state?.civs[civ]?.kind === 'cityState')
          performanceSamples.cityState.push(milliseconds);
        else if (ctx.observeRoundTiming) minorMs = (minorMs ?? 0) + milliseconds - roundMs;
        phaseMs += milliseconds;
        cityStateWatches.plan(civ, turn, plannedCommands);
        if (state) agendas.plan(state, civ);
      },
      onCommand(command, current, events) {
        commands.push(command);
        for (const event of events) collectedEvents.push(event);
        const seat = majors[command.civ];
        if (seat && command.type === 'SetAIMemory') {
          const { focus, focusTurn } = command.memory;
          if (seat.focus.at(-1)?.focus !== focus) seat.focus.push({ focus, focusTurn });
          siege.observe(seat.civ, current.meta.turn, command.memory.operation);
        }
        observeEvents(observers, current, events);
        for (const event of events) {
          if (event.type === 'PantheonFounded' && majors[event.civ])
            gateMetrics.pantheonTurns.push(event.turn);
          if (
            event.type === 'UnitCreated' &&
            event.unitType === 'unit.settler' &&
            (event.cause === 'trained' || event.cause === 'purchased') &&
            majors[event.owner]
          )
            gateMetrics.settlersBuilt++;
          settlements.observe(
            event,
            majors.length,
            (tile) => mainlandB !== 0 && current.map.tiles[tile]?.landmass === mainlandB,
          );
          siege.event(event);
          retention.event(event);
          if ('civ' in event && typeof event.civ === 'number')
            probes[event.civ]?.event(event, current, event.civ);
          if (
            event.type === 'TechResearched' &&
            event.tech === 'tech.navigation' &&
            majors[event.civ]
          )
            firstNavigation ??= event.turn;
          if (event.type === 'VillageEntered' && majors[event.civ]) firstVillage ??= event.civ;
          if (
            event.type === 'CityTransferred' &&
            event.how === 'captured' &&
            majors[event.from] &&
            majors[event.to]
          )
            captures.push(event.turn);
          if (
            firstWar === null &&
            event.type === 'WarDeclared' &&
            event.aggressor < majors.length &&
            event.target < majors.length
          )
            firstWar = event.turn;
        }
        if (
          events.some(({ type }) => type === 'VictoryAchieved') &&
          current.victory.winner !== null
        )
          victoryFocus = current.ai[current.victory.winner]?.focus ?? null;
        if (!seat || command.type !== 'EndTurn') return;
        for (const unit of Object.values(current.units)) {
          if (unit.owner !== seat.civ || unit.type !== 'unit.settler') continue;
          const last = settlers.get(unit.id);
          const count = last?.tile === unit.tile ? last.count + 1 : 1;
          settlers.set(unit.id, { tile: unit.tile, count });
          if (count >= rules.constants.TEST!.IDLE_SETTLER_TURNS!) idle.add(unit.id);
        }
      },
      async onRound(current) {
        const round = current.meta.turn - Number(current.meta.phase !== 'ended');
        economy.afterRound(current);
        retention.round(current, round);
        for (const seat of majors) probes[seat.civ]!.sample(current, ctx, seat.civ, round);
        for (const { civ, metrics } of majors)
          if (metrics.policy20?.turn === round && metrics.policy20.focus === 'culture')
            for (const other of majors)
              if (
                other.civ !== civ &&
                current.civs[other.civ]?.alive &&
                current.ai[other.civ]?.focus !== 'culture'
              )
                gateMetrics.policiesAtCulture20.push(
                  current.culture.civs[other.civ]?.policies.length ?? 0,
                );
        for (const seat of majors)
          if (
            seat.metrics.landOut === null &&
            current.civs[seat.civ]?.alive &&
            !freeSites[seat.civ]!(current)
          )
            seat.metrics.landOut = { turn: round, focus: current.ai[seat.civ]?.focus ?? null };
        const sampleEmpire = samples.has(round);
        if (sampleEmpire || [60, 120, 180].includes(round))
          for (const seat of majors) {
            if (!sampleEmpire && !current.civs[seat.civ]?.alive) continue;
            const summary = empire(current, ctx, seat.civ);
            if (sampleEmpire) seat.samples[round] = summary;
            if (current.civs[seat.civ]?.alive) {
              watch.push(watchSnapshot(current, ctx, seat.civ, round, summary.gold));
              if (sampleEmpire) {
                const { gated, shortages } = supplyStatus(current, ctx, seat.civ);
                supply.push({
                  turn: round,
                  civ: seat.civ,
                  gated,
                  unsupplied: shortages.reduce((sum, entry) => sum + entry.unsupplied.length, 0),
                });
              }
            }
          }
        if (round === 140)
          mainlandBCity =
            secondary === 0
              ? null
              : Object.values(current.cities).some(
                  ({ owner, tile }) =>
                    !!majors[owner] && current.map.tiles[tile]!.landmass === secondary,
                );
        if (options.saveEvery && round % options.saveEvery === 0) {
          const hash = hashState(current);
          checkpoints.push({ command: commands.length, turn: current.meta.turn, hash });
          const save = await createSave(
            current,
            {
              name: `Simulation ${g}, turn ${round}`,
              gameId: `sim-${options.seed}-${g}`,
              buildId,
              playSeconds: 0,
            },
            'auto',
            new Date(round * 1000).toISOString(),
          );
          await store.write(save);
          await mkdir(artifacts, { recursive: true });
          await writeSnapshot(artifacts, `sim-save-${g}-${round}`, await store.read(save.id));
          await store.remove(save.id);
        }
      },
    });
  } catch (cause) {
    const failure = cause instanceof Error ? cause : new Error(String(cause));
    error = {
      g,
      seed: options.seed,
      turn: state?.meta.turn ?? 1,
      civ: state?.meta.activeCiv ?? 0,
      message: failure.message,
      stack: failure.stack ?? '',
    };
    await mkdir(artifacts, { recursive: true });
    await writeFile(
      join(artifacts, `sim-fail-${g}.json`),
      JSON.stringify({
        setup,
        rulesetHash: rules.hash,
        overrides,
        buildId,
        commands,
        checkpoints,
        base: null,
      }) + '\n',
    );
  }
  for (const observer of observers) observer.finishRound();
  for (const seat of majors) seat.eliminatedTurn = state?.civs[seat.civ]?.eliminatedTurn ?? null;
  return {
    game: {
      g,
      setup,
      outcome: error ? 'error' : state?.meta.phase === 'ended' ? 'victory' : 'timeout',
      winner: state?.victory.winner ?? null,
      type: state?.victory.type ?? null,
      turn: state?.victory.turn ?? state?.meta.turn ?? 1,
      majors,
      firstWar,
      firstNavigation,
      mainlandBCity,
      cityMilestones: settlements.milestones,
      mainlandBFoundings: mainlandB === 0 ? null : settlements.mainlandBFoundings,
      ancientScores: majors.flatMap(({ civ }) => {
        const score = state?.eras.civs[civ]?.ages.find(({ era }) => era === 'era.classical')?.score;
        return score == null ? [] : [score];
      }),
      firstVillage,
      victoryFocus,
      captures,
      sieges: siege.sieges,
      watch,
      income: economy.income,
      greatWorkCulture: economy.greatWorkCulture,
      cityStateWatches: cityStateWatches.result(state),
      earlyProduction,
      agendaTurns: agendas.counts,
      diplomacyDecisions,
      namedEurekas,
      supply,
      lifetimeCulture: Object.fromEntries(
        majors.map(({ civ }) => [civ, state?.culture.civs[civ]?.lifetime ?? 0]),
      ),
      production: [...economy.production.values()],
      cityTurns: economy.cityTurns,
      traderTurns: economy.traderTurns,
      wars: wars.wars,
      emptyTreasury: Object.fromEntries(economy.emptyTreasury),
      retainedCaptures: retention.results,
      religionRevolts,
      ...religiousWatches,
      siteProgress: siteProgress.results(),
      idleSettlers: idle.size,
      gateMetrics,
      error,
      hash: state ? hashState(state) : null,
    },
    timing: { g, gameMs: performance.now() - started, plans, ...performanceSamples },
    events: collectedEvents,
  };
}

import { lstat, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Ruleset } from '#data/ruleset.ts';
import { createSave } from '#host/persistence/save.ts';
import { MemorySaveStore } from '#host/persistence/store.ts';
import { createContext, createGame, hashState } from '#rules/api.ts';
import type { Command, GameSetup, GameState } from '#rules/api.ts';
import { playRounds } from '../lib/drive.ts';
import { simulationSetup } from './setup.ts';
import type { SetupOptions } from './setup.ts';

export type GameOptions = SetupOptions & {
  maxTurns: number;
  checkInvariants: 'off' | 'round' | 'command';
  saveEvery?: number | undefined;
};

const samples = new Set([50, 100, 150]);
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

function empire(state: Readonly<GameState>, civ: number) {
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  return {
    cities: cities.length,
    population: cities.reduce((total, city) => total + city.population, 0),
    techs: state.tech.civs[civ]?.known.length ?? 0,
    policies: state.culture.civs[civ]?.policies.length ?? 0,
  };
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
  let setup: GameSetup | null = null;
  let state: GameState | undefined;
  let firstWar: number | null = null;
  let error: {
    g: number;
    seed: string;
    turn: number;
    civ: number;
    message: string;
    stack: string;
  } | null = null;
  const commands: Command[] = [];
  const checkpoints: { command: number; turn: number; hash: string }[] = [];
  const majors: {
    civ: number;
    civilization: GameSetup['players'][number]['civType'];
    focus: { focus: GameState['ai'][number]['focus']; focusTurn: number }[];
    eliminatedTurn: number | null;
    samples: Record<number, ReturnType<typeof empire>>;
  }[] = [];
  const plans: number[] = [];
  const settlers = new Map<number, { tile: number; count: number }>();
  const idle = new Set<number>();
  const started = performance.now();
  const store = new MemorySaveStore();
  try {
    setup = simulationSetup(rules, options, g);
    state = createGame(setup, ctx).state;
    majors.push(
      ...setup.players.map(({ civType }, civ) => ({
        civ,
        civilization: civType,
        focus: [],
        eliminatedTurn: null,
        samples: {},
      })),
    );
    await playRounds(state, ctx, {
      maxTurn: options.maxTurns,
      checkRound: options.checkInvariants !== 'off',
      onPlan: (civ, milliseconds) => {
        if (civ < majors.length) plans.push(milliseconds);
      },
      onCommand(command, current, events) {
        commands.push(command);
        const seat = majors[command.civ];
        if (seat && command.type === 'SetAIMemory') {
          const { focus, focusTurn } = command.memory;
          if (seat.focus.at(-1)?.focus !== focus) seat.focus.push({ focus, focusTurn });
        }
        for (const event of events)
          if (
            firstWar === null &&
            event.type === 'WarDeclared' &&
            event.aggressor < majors.length &&
            event.target < majors.length
          )
            firstWar = event.turn;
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
        if (samples.has(round))
          for (const seat of majors) seat.samples[round] = empire(current, seat.civ);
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
      idleSettlers: idle.size,
      error,
      hash: state ? hashState(state) : null,
    },
    timing: { g, gameMs: performance.now() - started, plans },
  };
}

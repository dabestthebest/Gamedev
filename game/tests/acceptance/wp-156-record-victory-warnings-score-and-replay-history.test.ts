import { expect, test } from 'vitest';
import { createController } from '#host/controller.ts';
import { encodeSave } from '#host/persistence/codec.ts';
import { MemorySaveStore } from '#host/persistence/store.ts';
import { hallOfFameRecord } from '#host/persistence/hallOfFame.ts';
import { planBatch } from '#host/syncAIHost.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import {
  applyCommand,
  createContext,
  createGame,
  endGameSummary,
  replayCitiesAt,
  replayOwnersAt,
  score,
  victoryProgress,
} from '#rules/api.ts';
import { addLumpProduction } from '#rules/cities/production.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { PolicyId } from '#rules/state/ids.ts';
import { processRound } from '#rules/turn/order.ts';
import { hallOfFameScore } from '#rules/victory/score.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const rules = loadRuleset();
const seats = [
  { civType: 'civ.rome', human: true },
  { civType: 'civ.korea', human: false },
  { civType: 'civ.greece', human: false },
] as const;

function fixture(turn: number) {
  const { state, ctx, units, tiles } = makeState(['gEg.g.g.gAg.g.g.gBg.g.g.gYgCg.g.g.gD'], {
    rules,
    turn,
    civs: [...seats],
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      C: { owner: 2, type: 'unit.settler' },
      D: { owner: 2, type: 'unit.settler' },
      Y: { owner: 0, type: 'unit.swordsman' },
      E: { owner: 0, type: 'unit.settler' },
    },
  });
  state.map.starts = [tiles.A!, tiles.B!, tiles.C!];
  const select = (id: number) => {
    state.meta.activeCiv = id;
    state.meta.phase = id === 0 ? 'player' : 'ai';
  };
  const found = (id: number, label: string) => {
    select(id);
    expect(applyCommand(state, { type: 'FoundCity', civ: id, unit: units[label]! }, ctx).ok).toBe(
      true,
    );
    return state.cities[state.map.tiles[tiles[label]!]!.city!]!;
  };
  const [a, b, c, d] = [found(0, 'A'), found(1, 'B'), found(2, 'C'), found(2, 'D')];
  found(0, 'E');
  select(0);
  const tx = (run: (active: RulesContext<typeof rules>) => void) =>
    transact(state, ctx, SYSTEMS, run, { logged: new Set(), depthMax: 8, deliver: true });
  const transfer = (city: typeof a, to: number) =>
    tx((active) => transferCity(state, active, city, to, 'ceded'));
  return { state, ctx, units, tiles, a, b, c, d, tx, transfer, select };
}

test('WP-156-AC1 VIC-420 VIC-760: equal scores and turn 200 do not decide the game', () => {
  const { state, ctx } = fixture(200);
  state.history.moments = [];
  expect(seats.map((_, civ) => score(state, ctx, civ).total)).toEqual([14, 7, 14]);
  processRound(state, ctx, SYSTEMS, ROUND_STEPS, {});
  expect(state.meta).toMatchObject({ turn: 201, phase: 'player' });
  expect(state.victory.winner).toBeNull();
});

test('WP-156-AC2 WP-154-AC4 VIC-600 VIC-610 VIC-850: the turn-140 capital capture records once after game end', () => {
  const { state, ctx, b, c, tiles, units, transfer } = fixture(140);
  transfer(b, 0);
  addPair(state, pairKey(0, 2)).status = 'war';
  state.units[units.Y!]!.tile = tiles.Y!;
  c.hp = 0;
  const result = applyCommand(
    state,
    { type: 'MeleeAttack', civ: 0, unit: units.Y!, target: c.tile },
    ctx,
  );
  if (!result.ok) throw new Error(result.reason);
  expect(
    result.events.filter(({ type }) =>
      ['CityTransferred', 'VictoryAchieved', 'GameEnded'].includes(type),
    ),
  ).toMatchObject([
    { type: 'CityTransferred', from: 2, to: 0 },
    { type: 'VictoryAchieved', civ: 0, victoryType: 'domination', turn: 140, seenBy: [0, 1, 2] },
    { type: 'GameEnded', humanResult: 'victory', seenBy: [0, 1, 2] },
  ]);
  expect(state.history.turns.map(({ turn }) => turn)).toEqual([140]);
  expect(replayOwnersAt(state, 140)[c.tile]).toBe(1);
  expect(state.history.markers.at(-1)).toMatchObject({ kind: 'victory', subject: 'domination' });
  expect(state.civs[2]?.alive).toBe(true);
  expect(state.victory).toMatchObject({
    warnings: [],
    resume: { phase: 'player', activeCiv: 0, nextStep: null },
  });
});

test('WP-156-AC3 VIC-620 VIC-630 VIC-640 VIC-670: a capital warning is global, filtered by kind and re-arms', () => {
  const { state, ctx, a, transfer } = fixture(140);
  const first = transfer(a, 1).filter((event) => event.type === 'VictoryWarning');
  expect(first).toMatchObject([
    {
      civ: 1,
      kind: 'domination',
      stage: 'capitals',
      detail: { held: 2, required: 3 },
      seenBy: [0, 1, 2],
    },
  ]);
  expect(victoryProgress(state, ctx, 2).rows.find(({ civ }) => civ === 1)).toMatchObject({
    met: false,
    score: null,
    science: null,
    culture: null,
    domination: { held: 2, required: 3 },
  });
  expect(
    processRound(state, ctx, SYSTEMS, { victory: ROUND_STEPS.victory }, {}).some(
      ({ type }) => type === 'VictoryWarning',
    ),
  ).toBe(false);
  transfer(a, 0);
  expect(state.victory.warnings).toEqual([]);
  expect(transfer(a, 1).filter(({ type }) => type === 'VictoryWarning')).toMatchObject(
    first.map(({ civ, kind, stage, detail, seenBy }) => ({ civ, kind, stage, detail, seenBy })),
  );
});

test('WP-156-AC3 WP-155-AC4 WP-155-AC5 POL-740 VIC-640: policy and Utopia warnings survive or re-arm on loss', () => {
  const { state, c, d, tx, transfer } = fixture(168);
  const policies = rules.order.pol!.slice(0, 20) as PolicyId[];
  state.culture.civs[2] = {
    policies,
    culture: 0,
    lifetime: 0,
    freePolicies: 0,
    treesCompleted: [],
  };
  const stage = (events: ReturnType<typeof tx>) =>
    events.filter(({ type }) => type === 'VictoryWarning');
  expect(
    stage(
      tx((active) =>
        active.emit(
          { type: 'PolicyAdopted', policy: policies[17]!, civ: 2, free: true },
          { global: false, civs: [2], tiles: [] },
        ),
      ),
    ),
  ).toMatchObject([{ stage: 'policies', civ: 2, detail: { policies: 20 }, seenBy: [0, 1, 2] }]);
  const utopia = { kind: 'project', id: 'proj.utopia' } as const;
  const start = (city: typeof d) =>
    tx((active) => {
      city.queue = [utopia];
      addLumpProduction(state, active, city, 100, 'harvest');
    });
  expect(stage(start(d))).toMatchObject([
    { stage: 'utopia', civ: 2, detail: { progress: 100, cost: 4500 } },
  ]);
  transfer(d, 0);
  expect(state.victory.warnings).toEqual(['2:culture:policies']);
  expect(stage(start(c))).toMatchObject([{ stage: 'utopia', civ: 2 }]);
});

test('WP-156-AC3 VIC-600 VIC-620 VIC-640: noVictory preserves warnings but not game-ending victories', () => {
  const { state, a, c, transfer } = fixture(140);
  state.meta.setup.flags.noVictory = true;
  expect(transfer(a, 1)).toContainEqual(
    expect.objectContaining({
      type: 'VictoryWarning',
      civ: 1,
      kind: 'domination',
      stage: 'capitals',
      seenBy: [0, 1, 2],
    }),
  );
  transfer(a, 0);
  expect(state.victory.warnings).toEqual([]);
  expect(transfer(a, 1).some(({ type }) => type === 'VictoryWarning')).toBe(true);
  expect(
    transfer(c, 1).some(({ type }) => type === 'VictoryAchieved' || type === 'GameEnded'),
  ).toBe(false);
  expect(state.victory.winner).toBeNull();
});

test('WP-156-AC4 VIC-720 VIC-730 VIC-740: resume after step six without starting the round again', () => {
  const { state, ctx, b, c, transfer } = fixture(175);
  const id = 'proj.launch_capsule';
  const tile = b.tile + 1;
  Object.assign(state.map.tiles[tile]!, { city: b.id, owner: 1 });
  state.districts.byTile[tile] = {
    tile,
    city: b.id,
    type: 'dist.industrial_zone',
    builtAs: 'dist.industrial_zone',
    complete: true,
    pillaged: false,
    progress: 1,
    cost: 1,
    hp: 0,
    strikeTurn: null,
    buildings: [{ id: 'bld.factory', builtAs: 'bld.factory', pillaged: false, turn: 1 }],
  };
  state.tech.civs[1] = {
    known: ['tech.rocketry'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  state.victory.spaceComponents[1] = { 'proj.launch_booster': b.id, 'proj.launch_guidance': b.id };
  b.queue = [{ kind: 'project', id }];
  b.progress[`project:${id}`] = Number(rules.records[id]!.baseCost) - 1;
  const events = processRound(state, ctx, SYSTEMS, ROUND_STEPS, {});
  expect(events.some(({ type }) => type === 'TurnStarted')).toBe(false);
  expect(state.victory).toMatchObject({
    winner: 1,
    type: 'science',
    turn: 175,
    resume: { nextStep: 7 },
  });
  const continued = applyCommand(state, { type: 'ContinueAfterVictory', civ: 0 }, ctx);
  if (!continued.ok) throw new Error(continued.reason);
  expect(continued.events.some(({ type }) => type === 'RoundStarted')).toBe(false);
  expect(continued.events.slice(-2)).toMatchObject([
    { type: 'TurnStarted', turn: 176 },
    { type: 'CivTurnStarted', civ: 0 },
  ]);
  expect(state.history.turns.map(({ turn }) => turn)).toEqual([175]);
  expect(applyCommand(state, { type: 'Retire', civ: 0 }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TURN_RETIRE_DECIDED',
  });
  const later = [...transfer(b, 0), ...transfer(c, 0)];
  expect(later.some(({ type }) => type === 'VictoryAchieved' || type === 'VictoryWarning')).toBe(
    false,
  );
  expect(state.victory.winner).toBe(1);
});

test('WP-156-AC4 VIC-720: the controller resumes the AI seat that won during its own turn', async () => {
  const { state, a, c, select, transfer } = fixture(175);
  select(1);
  transfer(a, 1);
  transfer(c, 1);
  expect(state.victory.resume).toEqual({ phase: 'ai', activeCiv: 1, nextStep: null });
  const bytes = await encodeSave({
    format: 'game4x-save',
    schemaVersion: state.meta.schemaVersion,
    rulesetVersion: rules.version,
    rulesetHash: rules.hash,
    name: 'Continued AI turn',
    buildId: 'test',
    savedAt: '2026-01-01T00:00:00.000Z',
    gameId: 'test',
    playSeconds: 0,
    state,
  });
  const planned: number[] = [];
  const controller = createController(state.meta.setup, rules, {
    async plan(active) {
      planned.push(active.meta.activeCiv);
      return planBatch(active, rules);
    },
    dispose() {},
  });
  await controller.load(bytes);
  const result = await controller.dispatchAsync({ type: 'ContinueAfterVictory', civ: 0 });
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([expect.objectContaining({ type: 'GameContinued', civ: 0 })]),
  });
  expect(planned[0]).toBe(1);
  expect(controller.errors).toEqual([]);
  expect(controller.state.victory).toMatchObject({ winner: 1, continued: true, resume: null });
});

test('WP-156-AC5 VIC-770 VIC-780 VIC-790 VIC-800: Hall of Fame scores, retention and replacement', async () => {
  expect(hallOfFameScore(rules, 610, 'victory', 172, 125)).toEqual({ hofScore: 1207, rank: 6 });
  expect(hallOfFameScore(rules, 480, 'defeat', 200, 100)).toEqual({ hofScore: 480, rank: 2 });
  expect(hallOfFameScore(rules, 300, 'retired', 200, 150)).toEqual({ hofScore: 450, rank: 2 });
  const { state, ctx } = fixture(200);
  expect(applyCommand(state, { type: 'Retire', civ: 0 }, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'GameEnded', humanResult: 'retired' }),
    ]),
  });
  const record = hallOfFameRecord(state, endGameSummary(state, ctx, 75), {
    gameId: 'fixture',
    recordedAt: '2026-01-01T00:00:00.000Z',
    buildId: 'test',
  })!;
  const store = new MemorySaveStore();
  const keep = rules.constants.VIC!.HALL_OF_FAME_MAX!;
  for (let i = 0; i < keep; i++)
    await store.writeHallOfFame({ ...record, gameId: String(i), hofScore: 500 + i }, keep);
  await store.writeHallOfFame({ ...record, hofScore: 480 }, keep);
  expect(await store.listHallOfFame()).not.toContainEqual(
    expect.objectContaining({ gameId: 'fixture' }),
  );
  await store.writeHallOfFame({ ...record, gameId: '0', hofScore: 600 }, keep);
  expect(await store.listHallOfFame()).toHaveLength(50);
  expect((await store.listHallOfFame())[0]).toMatchObject({
    gameId: '0',
    hofScore: 600,
    humanResult: 'retired',
  });
});

test('WP-156-AC6 AC7 VIC-840 VIC-850 VIC-860 VIC-870 VIC-880: replay starts with city-states and tracks founding and razing', () => {
  const ctx = createContext(rules);
  const { state } = createGame(
    {
      seed: 'vic-51',
      mapSize: 'mapsize.small',
      mapType: 'maptype.continents',
      difficulty: 'diff.prince',
      players: [...seats],
      cityStateCount: 3,
      barbarians: 'off',
      villages: false,
      victories: { domination: true, science: true, culture: true },
      religionLimit: 'standard',
      startQuality: 'balanced',
      flags: {},
    },
    ctx,
  );
  expect(state.history.turns[0]).toMatchObject({ turn: 0, ownerDelta: expect.any(Array) });
  expect(state.history.turns[0]?.ownerDelta).toHaveLength(21);
  const cityStates = Object.values(state.cities).filter(
    ({ owner }) => state.civs[owner]?.kind === 'cityState',
  );
  expect(cityStates).toHaveLength(3);
  expect([...replayCitiesAt(state, 0).keys()]).toEqual(cityStates.map(({ tile }) => tile));
  for (const { id, owner, tile } of cityStates) {
    expect(replayCitiesAt(state, 0).get(tile)).toMatchObject({
      turn: 0,
      kind: 'cityFounded',
      civ: owner,
      subject: String(id),
    });
  }
  const unit = Object.values(state.units).find(
    ({ owner, type }) => owner === 0 && type === 'unit.settler',
  )!;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: unit.id }, ctx).ok).toBe(true);
  processRound(state, ctx, SYSTEMS, { history: ROUND_STEPS.history }, {});
  expect(state.history.turns[1]?.ownerDelta).toHaveLength(7);
  expect(replayOwnersAt(state, 0).filter(Boolean)).toHaveLength(21);
  expect(replayOwnersAt(state, 1).filter(Boolean)).toHaveLength(28);
  for (const turn of [50, 60]) {
    state.meta.turn = turn;
    transact(
      state,
      ctx,
      SYSTEMS,
      (active) =>
        active.emit(
          {
            type: turn === 50 ? 'CityRazed' : 'CityFounded',
            civ: 0,
            tile: unit.tile,
            city: state.map.tiles[unit.tile]!.city!,
          },
          { global: false, civs: [0], tiles: [unit.tile] },
        ),
      { logged: new Set(), depthMax: 8, deliver: true },
    );
  }
  expect([49, 55, 60].map((turn) => replayCitiesAt(state, turn).has(unit.tile))).toEqual([
    true,
    false,
    true,
  ]);
  expect(endGameSummary(state, ctx, 10)).toMatchObject({
    graphs: { turns: [0, 1] },
    replay: { lastTurn: 1 },
  });
});

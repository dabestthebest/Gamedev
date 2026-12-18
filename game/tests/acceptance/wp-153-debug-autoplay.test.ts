import { expect, test } from 'vitest';
import { createController } from '#host/controller.ts';
import { planBatch } from '#host/syncAIHost.ts';
import { hashState } from '#rules/api.ts';
import type { GameSetup } from '#rules/api.ts';
import { replay } from '#tools/replay.ts';
import { autoplayVictory } from '#tests/support/autoplayVictory.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

const setup: GameSetup = {
  seed: '42',
  mapSize: 'mapsize.small',
  mapType: 'maptype.continents',
  difficulty: 'diff.prince',
  players: [
    { civType: 'civ.rome', human: true },
    { civType: 'civ.korea', human: false },
  ],
  cityStateCount: 0,
  barbarians: 'off',
  villages: false,
  victories: { domination: true, science: true, culture: true },
  religionLimit: 'standard',
  startQuality: 'balanced',
  flags: {},
};

test('WP-153 WP-153-AC2 AI-950 ARCH-520: diagnostics do not change commands or hashes and omit unexplored cells', () => {
  const rules = testRuleset();
  const game = createController(setup, rules);
  const ordinary = planBatch(game.state, rules, 0);
  const { debug, ...batch } = planBatch(game.state, rules, 0, true);
  expect(ordinary).toEqual({ ...batch, debug: null });
  expect(debug).toMatchObject({ civ: 0, turn: 1 });
  expect(debug?.settle.sites.length).toBeGreaterThan(0);
  expect(debug?.danger).toHaveLength(game.state.map.tiles.length);
  expect(debug?.influence).toHaveLength(game.state.map.tiles.length);
  game.state.map.tiles.forEach((_, tile) => {
    if (game.fog(tile) !== 'unexplored') return;
    expect(debug?.danger[tile]).toBeNull();
    expect(debug?.influence[tile]).toBeNull();
    expect(debug?.settle.sites.some((entry) => entry.tile === tile)).toBe(false);
  });
});

test('WP-153 AI-060: autoplay queues Future Tech when the ordinary tree is exhausted', () => {
  const rules = testRuleset();
  const state = structuredClone(createController(setup, rules).state);
  state.tech.civs[0]!.known = rules.order.tech!.filter(
    (id): id is `tech.${string}` => id.startsWith('tech.') && id !== 'tech.future_tech',
  );
  const batch = planBatch(state, rules, 0, true);
  expect(batch.debug?.research).toEqual(['tech.future_tech']);
  expect(batch.commands).toContainEqual({
    type: 'SetResearch',
    civ: 0,
    queue: ['tech.future_tech'],
  });
  expect(batch.commands.at(-1)).toEqual({ type: 'EndTurn', civ: 0, force: false });
});

test('WP-153 AI-060 ARCH-550: interleaved autoplay rounds replay without retaining human AI permission', async () => {
  const rules = testRuleset();
  await expect(createController(setup, rules).autoplay(1)).rejects.toThrow('Autoplay is disabled');
  const game = createController(setup, rules, undefined, undefined, true);
  await game.autoplay(1);
  expect(game.state.civs[0]?.isHuman).toBe(true);
  const memory = game.state.ai[0]!;
  expect(game.dispatch({ type: 'SetAIMemory', civ: 0, memory })).toMatchObject({ ok: false });
  expect(game.dispatch({ type: 'EndTurn', civ: 0, force: true }).ok).toBe(true);
  await game.autoplay(2);
  expect(game.state.civs[0]?.isHuman).toBe(true);
  expect(game.errors).toEqual([]);
  const log = game.commandLog('test');
  expect(log.autoplayTurns?.map(({ at }) => at)).toEqual([0, 1, 1]);
  expect(await replay(log, rules)).toEqual({ turn: 5, hash: hashState(game.state) });
});

test('WP-153 AI-060 VIC-700: autoplay commits and replays a last-capital victory', async () => {
  const { state, save, rules } = await autoplayVictory();
  const game = createController(state.meta.setup, rules, undefined, undefined, true);
  await game.load(new Uint8Array(await save.data.arrayBuffer()));
  const events = await game.autoplay(1);
  expect(events.filter(({ type }) => type === 'GameEnded')).toMatchObject([
    { winner: 0, victoryType: 'domination', humanResult: 'victory' },
  ]);
  expect(game.state.meta.phase).toBe('ended');
  expect(game.errors).toEqual([]);
  expect(await replay(game.commandLog('test'), rules)).toEqual({
    turn: 1,
    hash: hashState(game.state),
  });
});

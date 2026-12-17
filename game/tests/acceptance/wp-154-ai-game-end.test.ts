import { expect, test } from 'vitest';
import { createController } from '#host/controller.ts';
import { encodeSave } from '#host/persistence/codec.ts';
import { planBatch } from '#host/syncAIHost.ts';
import { applyCommand, rebuildVisibility, validateCommand } from '#rules/api.ts';
import type { GameState } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';
import { playRounds } from '#tools/lib/drive.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-154-AC4 WP-023-AC1 VIC-700 ARCH-530: accept an AI batch that ends by capturing the last capital', async () => {
  const rules = loadRuleset();
  const { state, ctx, units, tiles } = makeState(['gAgXg.g.gB'], {
    rules,
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      X: { owner: 1, type: 'unit.warrior' },
    },
  });
  state.map.starts = [tiles.A!, tiles.B!];
  for (const [civ, label] of [
    [0, 'A'],
    [1, 'B'],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ === 0 ? 'player' : 'ai';
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  const pair = addPair(state, pairKey(0, 1));
  pair.status = 'war';
  pair.met = 1;
  state.units[units.X!]!.tile = tiles.X!;
  state.cities[state.civs[0]!.capital!]!.hp = 0;
  const preview = structuredClone(state);
  rebuildVisibility(preview, ctx);
  expect(applyCommand(preview, { type: 'EndTurn', civ: 0, force: true }, ctx).ok).toBe(true);
  expect(
    validateCommand(
      preview,
      { type: 'MeleeAttack', civ: 1, unit: units.X!, target: tiles.A! },
      ctx,
    ),
  ).toEqual({ ok: true });
  expect(planBatch(preview, rules).commands).toContainEqual({
    type: 'MeleeAttack',
    civ: 1,
    unit: units.X!,
    target: tiles.A!,
  });
  const elimination = structuredClone(preview);
  elimination.meta.setup.flags.noVictory = true;
  rebuildVisibility(elimination, ctx);
  await playRounds(elimination, ctx, { rounds: 1 });
  expect(elimination.meta.phase).toBe('ended');
  expect(elimination.victory.winner).toBeNull();
  const bytes = await encodeSave({
    format: 'game4x-save',
    schemaVersion: state.meta.schemaVersion,
    rulesetVersion: rules.version,
    rulesetHash: rules.hash,
    name: 'AI victory',
    buildId: 'test',
    savedAt: '2026-01-01T00:00:00.000Z',
    gameId: 'test',
    playSeconds: 0,
    state,
  });
  const ai = { plan: async (state: Readonly<GameState>) => planBatch(state, rules), dispose() {} };
  for (const worker of [undefined, ai]) {
    const controller = createController(state.meta.setup, rules, worker);
    await controller.load(bytes);
    const result = await controller.dispatchAsync({ type: 'EndTurn', civ: 0, force: true });
    expect(result.ok && result.events.filter(({ type }) => type === 'GameEnded')).toMatchObject([
      { winner: 1, victoryType: 'domination', humanResult: 'eliminated' },
    ]);
    expect(controller.state.meta.phase).toBe('ended');
    expect(controller.errors).toEqual([]);
  }
});

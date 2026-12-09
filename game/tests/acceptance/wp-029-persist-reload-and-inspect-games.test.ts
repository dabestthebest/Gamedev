import { expect, test } from 'vitest';
import { createController } from '#host/controller.ts';
import { createSave, writeSave } from '#host/persistence/save.ts';
import { MemorySaveStore } from '#host/persistence/store.ts';
import { hashState } from '#rules/api.ts';
import type { GameSetup } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { replay } from '#tools/replay.ts';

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

test('WP-029-AC1 ARCH-660 ARCH-680 ARCH-700 ARCH-720: manual saves restore the exact round and rejected bytes do not replace it', async () => {
  const rules = testRuleset();
  const ctl = createController(setup, rules);
  expect(ctl.dispatch(ctl.legal().find(({ type }) => type === 'FoundCity')!).ok).toBe(true);
  expect(ctl.dispatch({ type: 'EndTurn', civ: 0, force: true }).ok).toBe(true);
  const expected = hashState(ctl.state);
  const log = ctl.commandLog('test');
  expect(await replay(log, rules)).toEqual({ turn: 2, hash: expected });
  log.checkpoints[0]!.hash = 'different';
  await expect(replay(log, rules)).rejects.toThrow('Replay divergence at Turn 2');
  const store = new MemorySaveStore();
  const options = { name: 'Colony', gameId: 'test', buildId: 'test', playSeconds: 0 };
  const save = await createSave(ctl.state, options, 'named');
  await writeSave(store, save);
  await writeSave(
    store,
    await createSave(ctl.state, options, 'auto', '2026-01-01T00:00:00.000Z'),
    1,
  );
  await writeSave(
    store,
    await createSave(ctl.state, options, 'auto', '2026-01-02T00:00:00.000Z'),
    1,
  );
  expect((await store.list()).map(({ kind }) => kind)).toEqual(['named', 'auto']);
  const fresh = createController(setup, rules);
  await fresh.load(await store.read(save.id));
  expect(hashState(fresh.state)).toBe(expected);
  expect(await replay(fresh.commandLog('test'), rules)).toEqual({ turn: 2, hash: expected });
  await expect(fresh.load(new Uint8Array([1, 2, 3]))).rejects.toThrow('ERR_SAVE_CORRUPT');
  expect(hashState(fresh.state)).toBe(expected);
});

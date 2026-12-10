import { expect, test } from 'vitest';
import { createController } from '#host/controller.ts';
import { createSave } from '#host/persistence/save.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-070-AC6 ARCH-510 WORLD-550: refused End Turn surfaces applied automation events', async () => {
  const rules = testRuleset();
  const { state, tiles, units } = makeState(['gSgVg.'], {
    rules,
    units: { S: { owner: 0, type: 'unit.scout' } },
  });
  state.world.villages.push(tiles.V!);
  state.units[units.S!]!.order = { kind: 'explore' };
  const save = await createSave(
    state,
    { name: 'Exploring scout', gameId: 'wp070', buildId: 'test', playSeconds: 0 },
    'quick',
  );
  const controller = createController(state.meta.setup, rules, undefined, () => [
    { type: 'MoveUnit', civ: 0, unit: units.S!, path: [tiles.V!] },
  ]);
  await controller.load(new Uint8Array(await save.data.arrayBuffer()));

  const result = await controller.dispatchAsync({ type: 'EndTurn', civ: 0, force: true });

  expect(result).toMatchObject({
    ok: false,
    reason: 'ERR_TURN_BLOCKED',
    params: { kind: 'villageReward' },
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'UnitMoved', unit: units.S }),
      expect.objectContaining({ type: 'VillageEntered', unit: units.S, tile: tiles.V }),
    ]),
  });
  expect(controller.state.meta.turn).toBe(state.meta.turn);
  expect(controller.state.units[units.S!]!.tile).toBe(tiles.V);
  expect(controller.state.world.villageOffers[0]?.tile).toBe(tiles.V);
  expect(controller.commandLog('test').commands.map(({ type }) => type)).toEqual(['MoveUnit']);
});

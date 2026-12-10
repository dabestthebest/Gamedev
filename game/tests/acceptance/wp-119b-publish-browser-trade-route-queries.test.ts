import { expect, test } from 'vitest';
import { createController } from '#host/controller.ts';
import { createSave } from '#host/persistence/save.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-119b-AC1 WP-119b-AC2 WP-119b-AC3 UI-550: query known routes after load without committing a command', async () => {
  const { state, ctx, units, tiles } = makeState(['gAgTg.g.gBg.g.g.g.g.gCgU'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      C: { owner: 1, type: 'unit.settler' },
      T: { owner: 0, type: 'unit.trader' },
      U: { owner: 1, type: 'unit.trader' },
    },
  });
  for (const label of ['A', 'B', 'C']) {
    const settler = state.units[units[label]!]!;
    state.meta.activeCiv = settler.owner;
    expect(
      applyCommand(state, { type: 'FoundCity', civ: settler.owner, unit: settler.id }, ctx).ok,
    ).toBe(true);
  }
  state.meta.activeCiv = 0;
  const home = state.map.tiles[tiles.A!]!.city!;
  const destination = state.map.tiles[tiles.B!]!.city!;
  state.units[units.T!]!.homeCity = home;
  state.units[units.U!]!.homeCity = state.map.tiles[tiles.C!]!.city;
  state.tech.civs[0] = {
    known: ['tech.the_wheel'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const saved = await createSave(
    state,
    { name: 'Trade queries', gameId: 'trade', buildId: 'test', playSeconds: 0 },
    'quick',
  );
  const controller = createController(state.meta.setup, ctx.rules);
  await controller.load(new Uint8Array(await saved.data.arrayBuffer()));
  const before = hashState(controller.state);
  const log = controller.commandLog('test');
  expect(controller.tradeCapacity()).toBe(1);
  const options = controller.routeOptions(units.T!);
  expect(options.map(({ origin, destination }) => [origin, destination])).toEqual([
    [home, destination],
    [destination, home],
  ]);
  expect(controller.routeOptions(units.T!)).toEqual(options);
  expect(controller.routeOptions(units.U!)).toEqual([]);
  expect(hashState(controller.state)).toBe(before);
  expect(controller.commandLog('test')).toEqual(log);
});

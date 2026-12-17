import { createSave } from '#host/persistence/save.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { foodToGrow } from '#rules/cities/economy.ts';
import { transact } from '#rules/engine/transaction.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function tradeRouteSmokeSave(
  mode: 'idle' | 'active' | 'blocked' | 'range' | 'relay' | 'growth' | 'growth-and-post' = 'idle',
) {
  const extended = mode === 'range' || mode === 'relay';
  const { state, ctx, units, tiles } = makeState(
    [extended ? 'gAgTg.g.g.gB' + 'g.'.repeat(5) + 'gC' : 'gAgTg.g.gBg.g.gXg.g.gC'],
    {
      rules: loadRuleset(),
      civs: [{ civType: 'civ.korea', human: true }, { civType: 'civ.greece' }],
      turn: 16,
      units: {
        A: { owner: 0, type: 'unit.settler' },
        B: { owner: 0, type: 'unit.settler' },
        C: { owner: 0, type: 'unit.settler' },
        T: { owner: 0, type: 'unit.trader' },
      },
    },
  );
  for (const [label, name] of [
    ['A', 'Rome'],
    ['B', 'Antium'],
    ['C', 'Cumae'],
  ] as const) {
    if (!applyCommand(state, { type: 'FoundCity', civ: 0, unit: units[label]! }, ctx).ok)
      throw new Error(`Could not found ${name}`);
    state.cities[state.map.tiles[tiles[label]!]!.city!]!.customName = name;
  }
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
  if (mode === 'growth' || mode === 'growth-and-post') {
    for (const city of Object.values(state.cities)) {
      city.food = foodToGrow(ctx, city.population) - 1;
      city.queue = [{ kind: 'unit', id: 'unit.warrior' }];
    }
    state.tech.civs[0]!.queue = ['tech.pottery'];
  }
  const trader = state.units[units.T!]!;
  trader.homeCity = state.map.tiles[tiles.A!]!.city;
  trader.tile = tiles.A!;
  transact(state, ctx, SYSTEMS, (tx) => revealTiles(state, tx, 0, [...state.map.tiles.keys()]), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  if (mode === 'active' || mode === 'blocked' || mode === 'growth-and-post') {
    if (
      !applyCommand(
        state,
        {
          type: 'StartTradeRoute',
          civ: 0,
          unit: trader.id,
          destination: state.map.tiles[tiles.B!]!.city!,
        },
        ctx,
      ).ok
    )
      throw new Error('Could not establish Rome to Antium');
    state.meta.turn = Object.values(state.trade.routes)[0]!.lockedUntil;
  }
  if (mode === 'blocked')
    state.map.tiles[tiles.X!]!.owner = state.civs.find(({ kind }) => kind === 'barbarian')!.id;
  if (mode === 'relay') state.trade.posts[state.map.tiles[tiles.B!]!.city!] = [0];
  return createSave(
    state,
    { name: 'Trade routes smoke', gameId: 'trade-routes-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

import { createSave } from '#host/persistence/save.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { transact } from '#rules/engine/transaction.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function cityStateSmokeSave(withBonuses = false) {
  const { state, ctx, tiles, units } = makeState(
    [withBonuses ? 'gXgYg.g.g.g.gAgBgCg.' : 'g.g.g.gAgBgCg.'],
    {
      rules: loadRuleset(),
      turn: 16,
      gold: { 0: 100 },
      civs: [
        { civType: 'civ.rome', human: true },
        { civType: 'civ.korea' },
        { kind: 'cityState', cityStateType: 'cs.geneva' },
        { kind: 'cityState', cityStateType: 'cs.brussels' },
      ],
      units: {
        C: { owner: 2, type: 'unit.archer' },
        ...(withBonuses && { X: { owner: 0, type: 'unit.settler' as const } }),
      },
    },
  );
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) => createCityStateCity(state, active, 2, tiles.A!, [tiles.B!, tiles.C!]),
    {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    },
  );
  for (const [id, type] of [
    [2, 'cs.geneva'],
    [3, 'cs.brussels'],
  ] as const)
    state.cityStates.states[id] = {
      city: state.civs[id]!.capital,
      type,
      envoys: {},
      suzerain: null,
      quests: {},
      firstMet: null,
      questEmptied: {},
      directWars: [],
      envoysAtConquest: {},
      levy: null,
      levyReadyTurn: 0,
    };
  addPair(state, pairKey(0, 2)).met = 16;
  if (withBonuses) {
    if (!applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.X! }, ctx).ok)
      throw new Error('Could not found the capital');
    const tile = tiles.Y!;
    const city = state.civs[0]!.capital!;
    state.map.tiles[tile]!.city = city;
    state.districts.byTile[tile] = {
      tile,
      city,
      type: 'dist.campus',
      builtAs: 'dist.campus',
      complete: true,
      progress: 0,
      cost: 0,
      pillaged: false,
      hp: 0,
      strikeTurn: null,
      buildings: [],
    };
  }
  state.cityStates.influence[0] = { points: 0, unspent: 4 };
  return createSave(
    state,
    { name: 'City-states smoke', gameId: 'city-states-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

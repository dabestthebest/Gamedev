import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { healUnits } from '#rules/units/healing.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-150-AC4 CIV-130 UNIT-790: ships heal at the port rate in a Royal Navy Dockyard', () => {
  const { state, ctx, units, tiles } = makeState(['gC~D~S'], {
    rules: loadRuleset(),
    civs: [{ civType: 'civ.england', human: true }, { civType: 'civ.rome' }],
    units: {
      C: { owner: 0, type: 'unit.settler' },
      D: { owner: 0, type: 'unit.galley', hp: 50 },
      S: { owner: 0, type: 'unit.galley', hp: 50 },
    },
    owner: { D: 0, S: 0 },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const type = 'dist.royal_navy_dockyard';
  state.districts.byTile[tiles.D!] = {
    tile: tiles.D!,
    city: state.map.tiles[tiles.C!]!.city!,
    type,
    builtAs: type,
    complete: true,
    hp: 100,
    pillaged: false,
    strikeTurn: null,
    cost: 0,
    progress: 0,
    buildings: [],
  };
  const events = transact(state, ctx, [], (tx) => healUnits(state, tx), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  expect(events.filter(({ type }) => type === 'UnitHealed')).toMatchObject([
    { unit: units.D, amount: 30 },
    { unit: units.S, amount: 20 },
  ]);
});

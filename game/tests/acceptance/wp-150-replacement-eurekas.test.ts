import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import type { District } from '#rules/districts/slice.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { EventPayload } from '#rules/engine/types.ts';
import tech from '#rules/tech/system.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-150-AC4 CIV-130 TECH-430: unique districts and buildings count toward their base item Eurekas', () => {
  const { state, ctx, tiles, units } = makeState(['gCgAgBgDgEgFgGgHgI'], {
    rules: loadRuleset(),
    units: { C: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: [],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const city = state.map.tiles[tiles.C!]!.city!;
  function add(label: string, type: District['type'], building?: 'bld.university' | 'bld.madrasa') {
    const tile = tiles[label]!;
    state.districts.byTile[tile] = {
      type,
      builtAs: type,
      tile,
      city,
      complete: true,
      hp: 100,
      pillaged: false,
      strikeTurn: null,
      cost: 0,
      progress: 0,
      buildings: building ? [{ id: building, builtAs: building, pillaged: false, turn: 1 }] : [],
    };
    const event: EventPayload = building
      ? { type: 'BuildingCompleted', building, tile, city }
      : { type: 'DistrictCompleted', district: type, tile, city };
    return transact(
      state,
      ctx,
      [tech],
      (tx) => tx.emit(event, { tiles: [tile], civs: [0], global: false }),
      { logged: new Set(), depthMax: 8, deliver: true },
    ).flatMap((event) => (event.type === 'EurekaTriggered' ? [event.tech] : []));
  }
  expect(add('A', 'dist.theater_square')).not.toContain('tech.electricity');
  expect(add('B', 'dist.acropolis')).not.toContain('tech.electricity');
  expect(add('D', 'dist.acropolis')).toContain('tech.electricity');
  expect(add('E', 'dist.harbor')).not.toContain('tech.navigation');
  expect(add('F', 'dist.royal_navy_dockyard')).toContain('tech.navigation');
  expect(add('G', 'dist.campus', 'bld.university')).not.toContain('tech.printing_press');
  expect(add('H', 'dist.campus', 'bld.madrasa')).toContain('tech.printing_press');
  expect(add('I', 'dist.campus', 'bld.madrasa')).toContain('tech.scientific_theory');
});

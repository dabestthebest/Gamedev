import { expect, test } from 'vitest';
import { applyCommand, hashState } from '#rules/api.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-016-AC1 WP-016-AC2 WP-016-AC4 WP-016-AC5 WP-016-AC6 CITY-010 CITY-020 CITY-030 CITY-110 CITY-910 CITY-920: first City Center and Palace, later City Center, refusals and rename', () => {
  function run() {
    const { state, ctx, tiles } = makeState(['gAgBg.g.gCg.'], {
      units: {
        A: { type: 'unit.settler', owner: 0 },
        B: { type: 'unit.settler', owner: 0 },
        C: { type: 'unit.settler', owner: 0 },
      },
    });
    const rules = {
      ...ctx.rules,
      records: {
        ...ctx.rules.records,
        'civ.rome': { cityNames: ['CITY_ROME_01', 'CITY_ROME_02'] },
      },
    };
    const active = { ...ctx, rules };
    state.map.tiles[tiles.A!]!.feature = 'feat.woods';
    const [a, b, c] = Object.values(state.units);
    const result = applyCommand(state, { type: 'FoundCity', civ: 0, unit: a!.id }, active);
    expect(result.ok && result.events.map((event) => event.type)).toEqual([
      'UnitRemoved',
      'TileChanged',
      'RoadBuilt',
      'TileChanged',
      'CityFounded',
      'TileClaimed',
      'TileClaimed',
    ]);
    expect(state.units[a!.id]).toBeUndefined();
    expect(state.map.tiles[tiles.A!]).toMatchObject({ feature: null, road: true });
    const capital = Object.values(state.cities)[0]!;
    expect(capital.nameKey).toBe('CITY_ROME_01');
    expect(state.civs[0]).toMatchObject({ capital: capital.id, originalCapital: capital.id });
    expect(state.districts.byTile[tiles.A!]).toMatchObject({
      complete: true,
      type: 'dist.city_center',
      buildings: [{ id: 'bld.palace' }],
    });
    const before = hashState(state);
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: b!.id }, active)).toEqual({
      ok: false,
      reason: 'ERR_CITY_FOUND_TOO_CLOSE',
      params: { city: capital.id, distance: 1 },
    });
    expect(hashState(state)).toBe(before);
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: c!.id }, active).ok).toBe(true);
    const second = Object.values(state.cities)[1]!;
    expect(second.nameKey).toBe('CITY_ROME_02');
    expect(state.districts.byTile[tiles.C!]!.buildings).toEqual([]);
    expect(
      applyCommand(state, { type: 'RenameCity', civ: 0, city: second.id, name: ' ' }, active),
    ).toMatchObject({
      ok: false,
      reason: 'ERR_CITY_NAME_INVALID',
    });
    expect(
      applyCommand(state, { type: 'RenameCity', civ: 0, city: second.id, name: ' Ostia ' }, active)
        .ok,
    ).toBe(true);
    expect(second).toMatchObject({ nameKey: null, customName: 'Ostia' });
    expectInvariants(state, active);
    return hashState(state);
  }
  expect(run()).toBe(run());
});

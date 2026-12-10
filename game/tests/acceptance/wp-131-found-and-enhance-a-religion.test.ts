import { expect, test } from 'vitest';
import {
  applyCommand,
  cityYields,
  getBlockers,
  legalCommands,
  validateCommand,
} from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { stateReligion } from '#rules/religion/founding.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gSgAg.g.g.'], { units: { S: { owner: 0, type: 'unit.settler' } } });
  const { state, ctx, units, tiles } = f;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  city.population = 4;
  state.religion.cities[city.id]!.pressure.none = 400;
  state.religion.cities[city.id]!.followers.none = 4;
  state.religion.foundable = [0];
  const site = {
    tile: tiles.A!,
    city: city.id,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    complete: true,
    progress: 540,
    cost: 540,
    hp: 100,
    strikeTurn: null,
    pillaged: true,
    buildings: [],
  } as const;
  const found: Extract<Command, { type: 'FoundReligion' }> = {
    type: 'FoundReligion',
    civ: 0,
    religion: 'religion.buddhism',
    holyCity: city.id,
    name: null,
    beliefs: ['bel.tithe', 'bel.work_ethic'],
  };
  return { ...f, city, site: { ...site, buildings: [] }, found };
}

test('WP-131-AC1 WP-131-AC2 WP-131-AC3 WP-131-AC6 REL-300 REL-310 REL-320 REL-330 REL-340 REL-350 REL-360 REL-400: founding is legal and replayable from a pillaged Holy Site', () => {
  function run() {
    const { state, ctx, city, found, site } = fixture();
    expect(validateCommand(state, found, ctx)).toMatchObject({
      reason: 'ERR_REL_HOLY_CITY_INVALID',
    });
    state.districts.byTile[site.tile] = site;
    expect(getBlockers(state, 0, ctx)).toContainEqual({ kind: 'foundReligion', hard: false });
    expect(legalCommands(state, 0, ctx)).toContainEqual(found);
    expect(validateCommand(state, { ...found, name: ' Buddhism ' }, ctx)).toMatchObject({
      reason: 'ERR_REL_NAME_INVALID',
    });
    expect(validateCommand(state, { ...found, name: ' zOrOaStRiAnIsM ' }, ctx)).toMatchObject({
      reason: 'ERR_REL_NAME_INVALID',
    });
    expect(
      validateCommand(state, { ...found, beliefs: ['bel.tithe', 'bel.wat'] }, ctx),
    ).toMatchObject({ reason: 'ERR_REL_BELIEF_CLASS' });
    const result = applyCommand(state, { ...found, name: '  Lanterns  ' }, ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    expect(
      result.events.filter(({ type }) => type === 'CityConverted' || type === 'ReligionFounded'),
    ).toMatchObject([
      { type: 'CityConverted', to: 'religion.buddhism', cause: 'founding', by: null },
      { type: 'ReligionFounded', holyCity: city.id, beliefs: found.beliefs },
    ]);
    expect(state.religion.religions[found.religion]).toMatchObject({
      customName: 'Lanterns',
      holyCity: city.id,
    });
    expect(state.religion.cities[city.id]).toMatchObject({
      pressure: { none: 400, 'religion.buddhism': 1200 },
      followers: { none: 1, 'religion.buddhism': 3 },
      majority: 'religion.buddhism',
    });
    expect(state.religion.foundable).toEqual([]);
    expect(stateReligion(state, 0)).toBe(found.religion);
    expect(getBlockers(state, 0, ctx)).not.toContainEqual({ kind: 'foundReligion', hard: false });
    return result.events;
  }
  expect(run()).toEqual(run());
});

test('WP-131-AC4 WP-131-AC5 REL-410 REL-420 REL-430 REL-440 REL-450 REL-460: active buildings, founder tech and the majority gate each apply independently', () => {
  const { state, ctx, city, found, site } = fixture();
  state.districts.byTile[site.tile] = site;
  const district = state.districts.byTile[site.tile]!;
  expect(applyCommand(state, found, ctx).ok).toBe(true);
  const enhance = {
    type: 'EnhanceReligion',
    civ: 0,
    beliefs: ['bel.wat', 'bel.scripture'],
  } satisfies Command;
  state.civs[0]!.faith = 2400;
  expect(validateCommand(state, enhance, ctx)).toMatchObject({ reason: 'ERR_REL_NO_TEMPLE' });
  district.pillaged = false;
  for (const id of ['bld.shrine', 'bld.temple'] as const)
    district.buildings.push({ id, builtAs: id, pillaged: false, turn: 0 });
  const workEthic = () =>
    cityYields(state, ctx, city).production.parts.filter(
      ({ source }) => source?.id === 'bel.work_ethic',
    );
  expect(workEthic()).toHaveLength(2);
  const tithe = () =>
    ctx
      .providedEffects?.(state, ctx, { kind: 'civ', civ: 0 })
      .filter(({ source }) => source.id === 'bel.tithe')
      .map(({ effect }) => effect.params.amount);
  expect(tithe()).toEqual([20]);
  state.tech.civs[0] = {
    known: ['tech.theology'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  expect(tithe()).toEqual([20, 10]);
  const result = applyCommand(state, enhance, ctx);
  expect(result.ok && result.events).toContainEqual(
    expect.objectContaining({ type: 'ReligionEnhanced' }),
  );
  expect(state.civs[0]!.faith).toBe(0);
  expect(validateCommand(state, enhance, ctx)).toMatchObject({
    reason: 'ERR_REL_ALREADY_ENHANCED',
  });
  const item = { kind: 'building', id: 'bld.wat' } as const;
  expect(ctx.itemGate(state, ctx, city.id, item, 'queue')).toBeNull();
  state.religion.cities[city.id]!.majority = null;
  expect(workEthic()).toEqual([]);
  expect(ctx.itemGate(state, ctx, city.id, item, 'complete')).toBe('blocked');
  expect(stateReligion(state, 0)).toBe(found.religion);
});

test.each(['bel.defender_of_the_faith', 'bel.crusade'] as const)(
  'WP-131-AC4 REL-420: active combat enhancer %s can be chosen and applied',
  (belief) => {
    const { state, ctx, found, site } = fixture();
    state.districts.byTile[site.tile] = { ...site, pillaged: false };
    const district = state.districts.byTile[site.tile]!;
    for (const id of ['bld.shrine', 'bld.temple'] as const)
      district.buildings.push({ id, builtAs: id, pillaged: false, turn: 0 });
    expect(applyCommand(state, found, ctx).ok).toBe(true);
    state.civs[0]!.faith = 2400;
    const enhance = {
      type: 'EnhanceReligion',
      civ: 0,
      beliefs: ['bel.wat', belief],
    } satisfies Command;
    expect(legalCommands(state, 0, ctx)).toContainEqual(enhance);
    expect(applyCommand(state, enhance, ctx).ok).toBe(true);
    expect(state.civs[0]!.faith).toBe(0);
    expect(state.religion.religions[found.religion]?.enhanced).toBe(true);
    expect(state.religion.religions[found.religion]?.beliefs).toContain(belief);
  },
);

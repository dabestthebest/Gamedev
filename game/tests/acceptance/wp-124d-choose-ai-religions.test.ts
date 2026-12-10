import { expect, test } from 'vitest';
import { chooseAIReligion } from '#ai/religions.ts';
import { planBatch } from '#host/syncAIHost.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import type { PressureWorld } from '#rules/religion/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-124d-AC1 WP-124d-AC2 WP-124d-AC3 AI-720 AI-030 AI-060: AI resolves its founding blocker before unforced End Turn', () => {
  const { state, ctx, units, tiles } = makeState(['gSgAg.g.'], {
    activeCiv: 1,
    units: { S: { owner: 1, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[1]!.capital!;
  const tile = tiles.A!;
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    complete: true,
    cost: 540,
    progress: 540,
    hp: 100,
    pillaged: false,
    strikeTurn: null,
    buildings: [],
  };
  state.religion.foundable = [1];
  const batch = planBatch(state, ctx.rules);
  expect(batch).toEqual(planBatch(state, ctx.rules));
  expect(batch.commands.find(({ type }) => type === 'FoundReligion')).toMatchObject({
    holyCity: city,
    religion: 'religion.buddhism',
    name: null,
    beliefs: ['bel.tithe', 'bel.work_ethic'],
  });
  expect(batch.commands.at(-1)).toMatchObject({ type: 'EndTurn', force: false });
  for (const command of batch.commands) expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(state.religion.foundable).toEqual([]);
});

test('WP-124d-AC1 WP-124d-AC2 AI-720 AI-030: projected foreign followers and focus determine the best legal beliefs', () => {
  const { ctx } = makeState(['g.g.']);
  const tithe = {
    type: 'FoundReligion',
    civ: 1,
    religion: 'religion.buddhism',
    holyCity: 0,
    name: null,
    beliefs: ['bel.tithe', 'bel.work_ethic'],
  } satisfies Command;
  const dialogue = {
    ...tithe,
    beliefs: ['bel.cross_cultural_dialogue', 'bel.work_ethic'],
  } satisfies Command;
  const own = new Set([0]);
  const world: PressureWorld = {
    cities: [
      {
        id: 0,
        tile: 0,
        population: 1,
        holySite: true,
        holyCity: null,
        pressure: { none: 100 },
        majority: null,
      },
      {
        id: 1,
        tile: 1,
        population: 12,
        holySite: false,
        holyCity: null,
        pressure: { none: 50_000 },
        majority: null,
      },
    ],
    routes: [],
    distance: (a, b) => Math.abs(a - b),
    percent: () => 0,
  };
  const values = {
    focusYield: 'science',
    plannedCities: [],
    shrines: 0,
    temples: 1,
    educationCities: 0,
    foreignReligionNearby: false,
    neighbourFollows: false,
    recentReligiousFaith: 0,
    aggression: 1,
  };
  expect(chooseAIReligion(ctx.rules, [dialogue, tithe], world, own, values)).toEqual(tithe);
  const converted = {
    ...world,
    cities: [world.cities[0]!, { ...world.cities[1]!, pressure: { none: 100 } }],
  };
  expect(chooseAIReligion(ctx.rules, [tithe, dialogue], converted, own, values)).toEqual(dialogue);
  const meetingHouse = {
    type: 'EnhanceReligion',
    civ: 1,
    beliefs: ['bel.meeting_house', 'bel.scripture'],
  } satisfies Command;
  const wat = { ...meetingHouse, beliefs: ['bel.wat', 'bel.scripture'] } satisfies Command;
  expect(chooseAIReligion(ctx.rules, [meetingHouse, wat], world, own, values)).toEqual(wat);
});

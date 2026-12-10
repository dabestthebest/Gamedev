import { expect, test } from 'vitest';
import { recruitScouts } from '#ai/automation.ts';
import { planAutomation } from '#ai/plan.ts';
import { roadJobs } from '#ai/unitJobs.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand, isVisible, rebuildVisibility, validateCommand } from '#rules/api.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

function research(
  ...known: NonNullable<ReturnType<typeof makeState>['state']['tech']['civs'][number]>['known']
) {
  return {
    known,
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
}

function borders(openBorders: boolean) {
  return {
    modifiers: [],
    grievances: 0,
    grievanceParts: { war: 0, capture: 0, shared: 0, other: 0, decay: 0 },
    captured: {},
    denounced: null,
    openBorders,
    promises: [],
    untrustworthyUntil: null,
    cooldowns: {},
    troopsOnBorder: 0,
    massingWarned: null,
    attitudeHistory: [],
  };
}

test('WP-070g-AC1 AI-380: a Builder interrupted before its job tile does not build', () => {
  const { state, ctx, tiles, units } = makeState(['gCgBgIgTgEg.'], {
    units: {
      C: { type: 'unit.settler', owner: 0 },
      B: { type: 'unit.builder', owner: 0, moves: 12 },
      E: { type: 'unit.warrior', owner: 1 },
    },
    tiles: { I: { resource: 'res.wine' }, T: { resource: 'res.wine' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  for (const tile of [tiles.I!, tiles.T!])
    Object.assign(state.map.tiles[tile]!, { owner: 0, city: state.civs[0]!.capital });
  state.cities[state.civs[0]!.capital!]!.worked = [tiles.T!];
  state.tech.civs[0] = research('tech.pottery');
  state.units[units.B!]!.order = { kind: 'automate' };
  rebuildVisibility(state, ctx);
  ctx.cache.visible.get(0)?.delete(tiles.E!);
  expect(isVisible(ctx, 0, tiles.E!)).toBe(false);
  expect(planAutomation(state, 0, ctx)).toEqual([
    { type: 'MoveUnit', civ: 0, unit: units.B, path: [tiles.I, tiles.T] },
  ]);
  expect(state.units[units.B!]!.tile).toBe(tiles.I);
  expect(isVisible(ctx, 0, tiles.E!)).toBe(true);
  expect(
    validateCommand(
      state,
      {
        type: 'BuildImprovement',
        civ: 0,
        unit: units.B!,
        improvement: 'imp.plantation',
      },
      ctx,
    ),
  ).toEqual({ ok: true });
  expect(state.map.tiles[tiles.I!]!.improvement).toBeNull();
});

test('WP-070g-AC2 AI-380: a road job detours around a district without a road', () => {
  const { state, ctx, tiles, units } = makeState(['gCgXg.g.gD', ' gAg.g.g.g.'], {
    units: { C: { type: 'unit.settler', owner: 0 }, D: { type: 'unit.settler', owner: 0 } },
  });
  for (const unit of [units.C!, units.D!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const tile = tiles.X!;
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    progress: 600,
    cost: 600,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  expect([...roadJobs(aiView(state, 0, ctx), 0)]).toEqual([tiles.A]);
});

test('WP-070g-AC3 AI-380: a Builder can start a detour without reducing hex distance', () => {
  const { state, ctx, tiles, units } = makeState(['m.gBm.gTgC', ' m.gAm.m.g.', 'm.g.g.g.g.'], {
    units: {
      B: { type: 'unit.builder', owner: 0, moves: 4 },
      C: { type: 'unit.settler', owner: 0 },
    },
    tiles: { T: { resource: 'res.wine' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  for (const [tile, row] of state.map.tiles.entries())
    if (tile !== tiles.T && tile !== tiles.C && row.owner === 0 && row.relief !== 'mountain')
      row.improvement = 'imp.farm';
  state.tech.civs[0] = research('tech.pottery');
  state.units[units.B!]!.order = { kind: 'automate' };
  expect(planAutomation(state, 0, ctx)).toEqual([
    { type: 'MoveUnit', civ: 0, unit: units.B, path: [tiles.A] },
  ]);
});

test('WP-070g-AC4 AI-410: a Scout with Shipbuilding follows a sea-only frontier route', () => {
  const { state, ctx, tiles, units } = makeState(['gS~A~.~.~.~.'], {
    units: { S: { type: 'unit.scout', owner: 0 } },
  });
  state.tech.civs[0] = research('tech.shipbuilding');
  state.units[units.S!]!.order = { kind: 'explore' };
  expect(planAutomation(state, 0, ctx)).toEqual([
    { type: 'MoveUnit', civ: 0, unit: units.S, path: [tiles.A] },
  ]);
});

test('WP-070g-AC5 AI-410: an inland city recruits an explorer for its Harbor frontier', () => {
  const { state, ctx, tiles, units } = makeState(['gCg.~H~.~.~.~.~.'], {
    units: { C: { type: 'unit.settler', owner: 0 } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const tile = tiles.H!;
  Object.assign(state.map.tiles[tile]!, { city, owner: 0 });
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.harbor',
    builtAs: 'dist.harbor',
    complete: true,
    progress: 750,
    cost: 750,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  state.meta.turn = ctx.rules.constants.AI!.SCOUT_RETIRE_TURN!;
  state.tech.civs[0] = research('tech.sailing', 'tech.navigation');
  rebuildVisibility(state, ctx);
  const selected: string[] = [];
  recruitScouts(aiView(state, 0, ctx), (command) => {
    if (command?.type !== 'SetQueue' || command.items[0]?.kind !== 'unit') return false;
    selected.push(command.items[0].id);
    return true;
  });
  expect(selected).toEqual(['unit.caravel']);
});

test('WP-070g-AC6 AI-380: a City Center luxury does not receive a missing-luxury bonus', () => {
  const { state, ctx, tiles, units } = makeState(['gLgCgF', ' gBg.g.'], {
    units: { C: { type: 'unit.settler', owner: 0 }, B: { type: 'unit.builder', owner: 0 } },
    tiles: { C: { resource: 'res.wine' }, L: { resource: 'res.wine' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  state.cities[state.civs[0]!.capital!]!.worked = [tiles.F!];
  state.map.tiles[tiles.B!]!.improvement = 'imp.farm';
  state.tech.civs[0] = research('tech.pottery');
  state.units[units.B!]!.order = { kind: 'automate' };
  const commands = planAutomation(state, 0, ctx);
  expect(commands[0]).toMatchObject({ type: 'MoveUnit' });
  expect(state.units[units.B!]!.tile).toBe(tiles.F);
});

test('WP-070g-AC3 AI-380: a Builder follows an open-border route to a later-turn job', () => {
  const { state, ctx, tiles, units } = makeState(['gBgAgXgTgC'], {
    units: {
      B: { type: 'unit.builder', owner: 0, moves: 4 },
      C: { type: 'unit.settler', owner: 0 },
    },
    tiles: { T: { resource: 'res.wine' } },
    owner: { X: 1 },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  state.tech.civs[0] = research('tech.pottery');
  state.units[units.B!]!.order = { kind: 'automate' };
  state.diplomacy.views['0>1'] = borders(true);
  expect(planAutomation(state, 0, ctx)).toEqual([]);
  state.diplomacy.views['1>0'] = borders(true);
  expect(planAutomation(state, 0, ctx)).toEqual([
    { type: 'MoveUnit', civ: 0, unit: units.B, path: [tiles.A] },
  ]);
});

test('WP-070g-AC5 AI-410: Harbor recruitment requires entry to intervening waters', () => {
  const { state, ctx, tiles, units } = makeState(['gCg.~H~X~.~.~.~.'], {
    units: { C: { type: 'unit.settler', owner: 0 } },
    owner: { X: 1 },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const tile = tiles.H!;
  Object.assign(state.map.tiles[tile]!, { city, owner: 0 });
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.harbor',
    builtAs: 'dist.harbor',
    complete: true,
    progress: 750,
    cost: 750,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  state.meta.turn = ctx.rules.constants.AI!.SCOUT_RETIRE_TURN!;
  state.tech.civs[0] = research('tech.sailing', 'tech.navigation');
  initialVisibility(state, ctx);
  const selected = () => {
    const items: string[] = [];
    recruitScouts(aiView(state, 0, ctx), (command) => {
      if (command?.type !== 'SetQueue' || command.items[0]?.kind !== 'unit') return false;
      items.push(command.items[0].id);
      return true;
    });
    return items;
  };
  state.diplomacy.pairs['0:1']!.met = state.meta.turn;
  expect(selected()).toEqual([]);
  state.diplomacy.views['1>0'] = borders(true);
  expect(selected()).toEqual(['unit.caravel']);
});

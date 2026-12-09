import { expect, test } from 'vitest';
import { planCivTurn, planCity } from '#ai/plan.ts';
import {
  applyCommand,
  districtCapacity,
  hashState,
  isExplored,
  isVisible,
  rebuildVisibility,
} from '#rules/api.ts';
import { suggestLayout } from '#host/syncAIHost.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

const research = (known: ('tech.astrology' | 'tech.writing')[]) => ({
  known,
  queue: [],
  progress: {},
  boosted: {},
  overflow: 0,
  futureTechs: 0,
  lifetime: 0,
  lastScience: 0,
});

function cityFixture(human: boolean) {
  const fixture = makeState(['g.g.g.g.', ' g.gSgAg.', 'g.gBg.g.'], {
    civs: [{ civType: 'civ.rome', human }, { civType: 'civ.korea' }],
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const { state, ctx, units } = fixture;
  expect(applyCommand(state, { type: 'FoundCity', unit: units.S!, civ: 0 }, ctx).ok).toBe(true);
  state.tech.civs[0] = research(['tech.astrology', 'tech.writing']);
  return { ...fixture, city: state.cities[state.civs[0]!.capital!]! };
}

test('WP-069-AC2 WP-069-AC4 WP-069-AC5 WP-069-AC6 AI-350 AI-360 DIST-960: the same deterministic whole-city plan serves AI and the human host without mutating the state', () => {
  const { state, ctx, tiles, city } = cityFixture(true);
  expect(districtCapacity(state, ctx, city).max).toBe(1);
  const before = hashState(state);
  const acceptedTiles = new Set([tiles.A!, tiles.B!]);
  const narrow = planCity(state, ctx, city, { explored: (tile) => acceptedTiles.has(tile) });
  expect(narrow.map(({ tile }) => tile)).toEqual([...acceptedTiles].sort((a, b) => a - b));
  expect(narrow.map(({ kind }) => kind).sort()).toEqual(['dist.campus', 'dist.holy_site']);
  const hosted = suggestLayout(state, ctx.rules, 0, city.id);
  expect(hosted).toHaveLength(2);
  expect(hosted).toEqual(
    planCity(state, ctx, city, { explored: (tile) => isExplored(state, 0, tile) }),
  );
  expect(suggestLayout(state, ctx.rules, 1, city.id)).toEqual([]);
  expect(suggestLayout(state, ctx.rules, 0, city.id)).toEqual(hosted);
  expect(hashState(state)).toBe(before);
  expect(state.districts.pins).toEqual({});
});

test('WP-069-AC2 AI-350 AI-360: the AI records its plan and planning turn in its own memory, not pins', () => {
  const { state, ctx, city } = cityFixture(false);
  const turn = state.meta.turn;
  const commands = planCivTurn(state, 0, ctx);
  const memory = commands.find((command) => command.type === 'SetAIMemory');
  expect(memory?.memory.timers[`plan.${city.id}`]).toBe(turn);
  expect(Object.values(memory?.memory.cityPlans[city.id] ?? {}).sort()).toEqual([
    'dist.campus',
    'dist.holy_site',
  ]);
  expect(commands.some(({ type }) => type === 'SetPin')).toBe(false);
  expect(state.districts.pins).toEqual({});
});

test('WP-069-AC2 AI-350: unlocking Writing adds a Campus even if its reservation lowers the score', () => {
  const { state, ctx, city } = cityFixture(false);
  state.tech.civs[0]!.known = ['tech.astrology'];
  planCivTurn(state, 0, ctx);
  expect(Object.values(state.ai[0]!.cityPlans[city.id]!)).toEqual(['dist.holy_site']);

  state.meta.activeCiv = 0;
  state.meta.phase = 'ai';
  state.meta.turn++;
  state.tech.civs[0]!.known.push('tech.writing');
  planCivTurn(state, 0, ctx);
  expect(Object.values(state.ai[0]!.cityPlans[city.id]!).sort()).toEqual([
    'dist.campus',
    'dist.holy_site',
  ]);
});

test('WP-069-AC2 AI-040 AI-360: unexplored mountains do not affect the choice between Campus sites', () => {
  const { state, ctx, city, tiles } = cityFixture(false);
  state.tech.civs[0]!.known = ['tech.writing'];
  const sites = [tiles.A!, tiles.B!];
  const explored = new Set([city.tile, ...sites]);
  const plan = () => planCity(state, ctx, city, { explored: (tile) => explored.has(tile) });
  const before = plan();
  expect(before).toHaveLength(1);
  const selected = before[0]!.tile;
  const other = sites.find((tile) => tile !== selected)!;
  const hidden = neighbours(state, other).find(
    (tile) => !explored.has(tile) && !neighbours(state, selected).includes(tile),
  )!;
  expect(hidden).toBeDefined();
  state.map.tiles[hidden]!.relief = 'mountain';
  expect(plan()).toEqual(before);
  explored.add(hidden);
  expect(plan()).toEqual([{ tile: other, kind: 'dist.campus' }]);
});

test('WP-069-AC2 AI-040 AI-360 DIST-960: a mapped mountain still informs both planners after the scout leaves', () => {
  const { state, ctx, units, tiles } = makeState(['gSgApBmMgRg.'], {
    units: { S: { owner: 0, type: 'unit.settler' }, R: { owner: 0, type: 'unit.scout' } },
    tiles: { A: { relief: 'hills' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', unit: units.S!, civ: 0 }, ctx).ok).toBe(true);
  state.tech.civs[0] = research(['tech.writing']);
  const city = state.cities[state.civs[0]!.capital!]!;
  const mountain = tiles.M!;
  const suggests = () => suggestLayout(state, ctx.rules, 0, city.id);
  expect(isVisible(ctx, 0, mountain)).toBe(true);
  expect(suggests()).toEqual([{ tile: tiles.B, kind: 'dist.campus' }]);

  delete state.units[units.R!];
  initialVisibility(state, ctx);
  rebuildVisibility(state, ctx);
  expect(isVisible(ctx, 0, mountain)).toBe(false);
  expect(isExplored(state, 0, mountain)).toBe(true);
  expect(suggests()).toEqual([{ tile: tiles.B, kind: 'dist.campus' }]);
  expect(planCity(state, ctx, city, { explored: (tile) => isExplored(state, 0, tile) })).toEqual(
    suggests(),
  );
});

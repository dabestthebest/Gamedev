import { expect, test } from 'vitest';
import { moveLanding, planLanding } from '#ai/landing.ts';
import { planLandOperation } from '#ai/operations.ts';
import { initialMemory } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { createBitset, encodeBitset, setBit } from '#core/bitset.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const { state, ctx, units, tiles } = makeState(
    ['gA~S~.~.~.~.gXg.g.', ' gL~T~.~.~.~.g.g.g.', 'gMgN~.~.~.~.g.g.g.', ' g.gP~.~.~.~.g.g.g.'],
    {
      activeCiv: 1,
      turn: 80,
      units: {
        A: { owner: 1, type: 'unit.settler' },
        X: { owner: 0, type: 'unit.settler' },
        L: { owner: 1, type: 'unit.swordsman' },
        M: { owner: 1, type: 'unit.swordsman' },
        N: { owner: 1, type: 'unit.catapult' },
        P: { owner: 1, type: 'unit.archer' },
        S: { owner: 1, type: 'unit.galley' },
        T: { owner: 1, type: 'unit.quadrireme' },
      },
    },
  );
  const attempt = (command: Command) => applyCommand(state, command, ctx).ok;
  expect(attempt({ type: 'FoundCity', civ: 1, unit: units.A! })).toBe(true);
  state.meta.activeCiv = 0;
  expect(attempt({ type: 'FoundCity', civ: 0, unit: units.X! })).toBe(true);
  state.meta.activeCiv = 1;
  const city = state.cities[state.civs[0]!.capital!]!;
  city.hp = 8;
  const all = new Set(state.map.tiles.map((_, tile) => tile));
  const bits = createBitset(all.size);
  all.forEach((tile) => setBit(bits, tile));
  state.civs[1]!.explored = encodeBitset(bits);
  ctx.cache.visible.set(1, all);
  state.tech.civs[1] = {
    known: ['tech.sailing', 'tech.archery', 'tech.shipbuilding'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const pair = addPair(state, '0:1');
  pair.met = 72;
  pair.status = 'war';
  pair.war = {
    since: 80,
    aggressor: 1,
    casusBelli: 'casus.surprise',
    points: {},
    cities: {},
    lastCityChangeTurn: 80,
    lastCombatTurn: null,
    lastKillTurn: null,
    jointPartners: {},
    separatePeaceAfter: null,
  };
  const memory = initialMemory(72);
  memory.posture = 'buildup';
  memory.warTarget = 0;
  const view = () => aiView(state, 1, ctx, memory);
  const plan = () => {
    planLandOperation(state, ctx, 1, memory, 1, view());
    planLanding(state, ctx, 1, memory, view());
  };
  const move = () => moveLanding(state, ctx, 1, memory, attempt);
  const advance = () => {
    state.meta.turn++;
    for (const unit of Object.values(state.units)) unit.moves = unit.maxMoves;
    ctx.cache.visible.set(1, new Set(all));
  };
  return { state, ctx, city, units, tiles, memory, view, plan, move, advance };
}

test('WP-123-AC6 AI-640: overseas reachability requires embarkation and ocean technology', () => {
  const { state, city, view, tiles } = fixture();
  const known = state.tech.civs[1]!.known;
  expect(view().landing(city.tile)?.port).toBe(tiles.A);
  known.pop();
  expect(view().landing(city.tile)).toBeUndefined();
  known.push('tech.shipbuilding');
  for (const tile of state.map.tiles) if (tile.terrain === 'ter.coast') tile.terrain = 'ter.ocean';
  expect(view().landing(city.tile)).toBeUndefined();
  known.push('tech.navigation');
  expect(view().landing(city.tile)?.port).toBe(tiles.A);
});

test('WP-123-AC1 WP-123-AC6 AI-640: assembles, embarks and disembarks an escorted overseas army', () => {
  const { state, memory, city, tiles, plan, move, advance, view } = fixture();
  plan();
  expect(memory.operation).toMatchObject({
    kind: 'landing',
    stage: 'embark',
    rally: tiles.A,
    targetCity: city.id,
  });
  const all = memory.operation!.units;
  move();
  expect(memory.operation?.stage).toBe('sail');
  expect(all.filter((id) => state.units[id]?.embarked)).toHaveLength(4);
  for (let i = 0; i < 8 && memory.operation?.stage !== 'siege'; i++) {
    advance();
    plan();
    move();
  }
  expect(
    memory.operation?.stage,
    JSON.stringify({
      beaches: [...view().landing(city.tile)!.beaches],
      units: all.map((id) => ({
        id,
        tile: state.units[id]?.tile,
        ends: [...view().automation.reachable(id).keys()],
      })),
    }),
  ).toBe('siege');
  expect(all.filter((id) => state.units[id]?.embarked)).toHaveLength(0);
});

test('WP-123-AC6 AI-650: aborts when more than one embarked unit is lost', () => {
  const { state, units, memory, plan, move, advance, tiles } = fixture();
  plan();
  move();
  advance();
  plan();
  delete state.units[units.L!];
  delete state.units[units.M!];
  advance();
  plan();
  expect(memory.operation).toBeNull();
  expect(memory.numbers['landing.return']).toBe(tiles.A);
});

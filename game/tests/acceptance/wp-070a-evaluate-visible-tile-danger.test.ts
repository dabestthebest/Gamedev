import { expect, test } from 'vitest';
import { aiView } from '#ai/view.ts';
import { applyCommand, createContext, hashState } from '#rules/api.ts';
import { damage } from '#rules/combat/math.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-070a-AC1 AC2 AC3 AC4 AC5 AC6 AI-190: visible Archer danger uses the target tile and ignores fortification', () => {
  const { ctx, state, tiles, units } = makeState(['gAg.g.gXg.gF'], {
    units: {
      A: { owner: 3, type: 'unit.archer' },
      X: { owner: 0, type: 'unit.warrior' },
    },
  });
  const archer = state.units[units.A!]!;
  const warrior = state.units[units.X!]!;
  warrior.fortifyTurns = 1;
  const visible = new Set(state.map.tiles.keys());
  ctx.cache.visible.set(0, visible);
  const read = () => aiView(state, 0, ctx).dangerTo;
  const sample = () => [tiles.X!, tiles.F!, -1].map((tile) => read()(warrior, tile));
  const before = hashState(state);
  expect(sample()).toEqual([37, 0, 0]);
  expect(sample()).toEqual([37, 0, 0]);
  expect(hashState(state)).toBe(before);
  state.map.tiles[tiles.X!]!.relief = 'hills';
  expect(read()(warrior, tiles.X!)).toBe(33);
  state.map.tiles[tiles.X!]!.relief = 'flat';
  archer.hp = 50;
  expect(read()(warrior, tiles.X!)).toBe(30);
  visible.delete(tiles.A!);
  expect(read()(warrior, tiles.X!)).toBe(0);
});

test('WP-070a-AC2 AI-190: naval melee covers coast and water, and civilians ignore ranged threats', () => {
  const { ctx, state, tiles, units } = makeState(['~G~WgCgIgA'], {
    units: {
      G: { owner: 3, type: 'unit.galley' },
      A: { owner: 3, type: 'unit.archer' },
      I: { owner: 0, type: 'unit.builder' },
    },
  });
  ctx.cache.visible.set(0, new Set(state.map.tiles.keys()));
  const builder = state.units[units.I!]!;
  const danger = aiView(state, 0, ctx).dangerTo;
  expect(danger(builder, tiles.W!)).toBe(100);
  expect(danger(builder, tiles.C!)).toBe(100);
  expect(danger(builder, tiles.I!)).toBe(0);
});

test('WP-070a-AC2 AI-190: rank by wounded attack strength before limiting threats', () => {
  const { ctx, state, tiles, units } = makeState(['gAgBgX'], {
    units: {
      A: { owner: 3, type: 'unit.archer', hp: 40 },
      B: { owner: 3, type: 'unit.warrior' },
      X: { owner: 0, type: 'unit.warrior' },
    },
  });
  const limited = createContext({
    ...ctx.rules,
    constants: {
      ...ctx.rules.constants,
      AI: { ...ctx.rules.constants.AI, AI_DANGER_MAX_THREATS: 1 },
    },
  });
  limited.cache.visible.set(0, new Set(state.map.tiles.keys()));
  expect(aiView(state, 0, limited).dangerTo(state.units[units.X!]!, tiles.X!)).toBe(30);
});

test('WP-070a-AC2 AI-190: siege reach and its unit penalty account for Expert Crew', () => {
  const { ctx, state, tiles, units } = makeState(['gAg.gXgY'], {
    units: {
      A: { owner: 3, type: 'unit.archer' },
      X: { owner: 0, type: 'unit.warrior' },
    },
  });
  const active = {
    ...ctx,
    rules: {
      ...ctx.rules,
      records: {
        ...ctx.rules.records,
        'uclass.siege': { military: true },
        'unit.archer': { ...ctx.rules.records['unit.archer'], class: 'uclass.siege', bombard: 37 },
      },
    },
  };
  ctx.cache.visible.set(0, new Set(state.map.tiles.keys()));
  const unit = state.units[units.X!]!;
  const read = () => aiView(state, 0, active).dangerTo;
  expect(read()(unit, tiles.X!)).toBe(30);
  expect(read()(unit, tiles.Y!)).toBe(0);
  state.units[units.A!]!.promotions.push('promo.expert_crew');
  expect(read()(unit, tiles.Y!)).toBe(30);
});

function strikeFixture() {
  const { ctx, state, tiles, units } = makeState(['gSgEgXg.g.g.g.gA'], {
    activeCiv: 1,
    units: {
      S: { owner: 1, type: 'unit.settler' },
      X: { owner: 0, type: 'unit.warrior' },
      A: { owner: 1, type: 'unit.archer' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
  state.diplomacy.pairs['0:1'] = {
    met: 1,
    status: 'war',
    war: null,
    peaceTreatyUntil: null,
    lastPeaceTurn: null,
    friendship: null,
    defensivePact: null,
    alliance: null,
    treatyEndedTurn: null,
    treatyEndedBy: null,
  };
  const city = Object.values(state.cities)[0]!;
  const encampment = {
    ...state.districts.byTile[city.tile]!,
    tile: tiles.E!,
    type: 'dist.encampment' as const,
    hp: 100,
  };
  state.districts.byTile[tiles.E!] = encampment;
  const visible = new Set([tiles.S!, tiles.E!, tiles.X!]);
  ctx.cache.visible.set(0, visible);
  const danger = () => aiView(state, 0, ctx).dangerTo(state.units[units.X!]!, tiles.X!);
  return { ctx, state, city, encampment, tiles, visible, danger };
}

test('WP-070a-AC2 AI-190: a hostile city and encampment add strikes only with standing walls', () => {
  const { ctx, city, encampment, danger } = strikeFixture();
  const strike = damage(ctx.rules, Infinity, -5, 100);
  expect(danger()).toBe(0);
  city.wallHp = 75;
  expect(danger()).toBe(2 * strike);
  encampment.pillaged = true;
  expect(danger()).toBe(strike);
});

test('WP-070a-AC2 AI-040 AI-190: private unlocks do not change city or encampment danger', () => {
  const { ctx, state, city, tiles, visible, danger } = strikeFixture();
  city.wallHp = 75;
  const strike = damage(ctx.rules, Infinity, -5, 100);
  expect(danger()).toBe(2 * strike);
  state.tech.civs[1] = {
    known: ['tech.archery'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  expect(danger()).toBe(2 * strike);
  visible.add(tiles.A!);
  const observedStrike = damage(ctx.rules, Infinity, 5, 100);
  expect(danger()).toBe(2 * observedStrike);
});

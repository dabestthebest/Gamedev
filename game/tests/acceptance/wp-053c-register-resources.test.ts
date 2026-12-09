import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, tileYield } from '#rules/api.ts';
import { resourceVisible } from '#rules/tiles/selectors.ts';
import { processRound } from '#rules/turn/order.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-053c-AC1 ARCH-170 ARCH-730: the registered resource file is frozen and loadable', () => {
  const source = new URL('../../data/rules/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', source), 'utf8')) as {
    files: string[];
  };
  expect(manifest.files.filter((file) => file === 'resources.json')).toEqual(['resources.json']);
  expect(readFileSync(new URL('../fixtures/ruleset/resources.json', import.meta.url))).toEqual(
    readFileSync(new URL('resources.json', source)),
  );
  expect(loadRuleset().order.res).toHaveLength(31);
});

test('WP-053c-AC2 TILE-410 TILE-510 TILE-575: Cattle support Pastures and Niter stays hidden until Machinery', () => {
  const { state, ctx, units, tiles } = makeState(['gSgB'], {
    units: { S: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.builder' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const tile = tiles.B!;
  const target = state.map.tiles[tile]!;
  const tech = (state.tech.civs[0] ??= {
    known: [],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  });
  tech.known.push('tech.animal_husbandry', 'tech.mining');
  const build = (improvement: 'imp.pasture' | 'imp.farm' | 'imp.mine') =>
    applyCommand(state, { type: 'BuildImprovement', civ: 0, unit: units.B!, improvement }, ctx);
  target.resource = 'res.cattle';
  expect(resourceVisible(state, ctx.rules, 'res.cattle', 0)).toBe(true);
  expect(tileYield(state, ctx, tile, 0).food.total).toBe(30);
  expect(build('imp.pasture').ok).toBe(true);
  expect(target.improvement).toBe('imp.pasture');

  const unit = state.units[units.B!]!;
  unit.moves = unit.maxMoves;
  target.terrain = 'ter.plains';
  target.resource = 'res.niter';
  expect(resourceVisible(state, ctx.rules, 'res.niter', 0)).toBe(false);
  expect(build('imp.mine')).toMatchObject({ ok: false, reason: 'ERR_TILES_INVALID_TERRAIN' });
  expect(build('imp.farm').ok).toBe(true);
  expect(target).toMatchObject({ resource: 'res.niter', improvement: 'imp.farm' });
  tech.known.push('tech.machinery');
  expect(resourceVisible(state, ctx.rules, 'res.niter', 0)).toBe(true);
  unit.moves = unit.maxMoves;
  expect(build('imp.mine').ok).toBe(true);
  expect(target.improvement).toBe('imp.mine');
  expectInvariants(state, ctx);
});

test('WP-053c-AC3 CITY-160: border growth prefers visible Cattle to a higher-yield tile at equal distance', () => {
  const { state, ctx, units, tiles } = makeState(['gAg.gSg.gC'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.map.tiles[tiles.A!]!.improvement = 'imp.farm';
  state.map.tiles[tiles.A!]!.relief = 'hills';
  state.map.tiles[tiles.C!]!.resource = 'res.cattle';
  city.border.store = 100;
  const events = processRound(
    state,
    ctx,
    SYSTEMS,
    { yields: ROUND_STEPS.yields, borders: ROUND_STEPS.borders },
    {},
  );
  expect(events.filter(({ type }) => type === 'TileClaimed')).toMatchObject([
    { city: city.id, tile: tiles.C, cause: 'culture' },
  ]);
  expectInvariants(state, ctx);
});

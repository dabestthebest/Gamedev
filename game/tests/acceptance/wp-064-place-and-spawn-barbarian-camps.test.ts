import { expect, test } from 'vitest';
import { isLegalCampSite } from '#rules/visibility/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-064-AC2 MAP-870: camp sites exclude unseen resources, visible land and active camp blocks', () => {
  const { state, ctx, tiles } = makeState(['gAg.g.g.gBg.g.g.g.gCg.~.~D'], { turn: 10 });
  const at = tiles.A!;
  const candidate = state.map.tiles[at]!;
  const legal = () => isLegalCampSite(state, ctx, at);
  expect(legal()).toBe(true);
  expect(isLegalCampSite(state, ctx, tiles.D!)).toBe(false);
  candidate.resource = 'res.iron';
  expect(legal()).toBe(false);
  candidate.resource = null;
  state.world.campBlocks[tiles.B!] = 10;
  expect(legal()).toBe(false);
  state.world.campBlocks[tiles.B!] = 9;
  state.world.campBlocks[tiles.C!] = 10;
  expect(legal()).toBe(true);
  ctx.cache.visible.set(1, new Set([at]));
  expect(legal()).toBe(false);
  state.civs[1]!.alive = false;
  expect(legal()).toBe(true);
});

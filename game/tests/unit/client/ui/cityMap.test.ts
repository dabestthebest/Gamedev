import { expect, test } from 'vitest';
import {
  districtTiles,
  purchaseTiles,
  queuePlacement,
  submitPlacement,
} from '#client/ui/cityMap.ts';
import { applyCommand, validateCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const data = makeState(['gCgAgBgDgEg.g.'], {
    units: { C: { owner: 0, type: 'unit.settler' } },
    gold: { 0: 100 },
  });
  const { state, ctx, units } = data;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.tech.civs[0] = {
    known: ['tech.writing', 'tech.bronze_working'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  return { ...data, city };
}

test('WP-077a-AC1 WP-077a-AC2 WP-077a-AC3 WP-077a-AC5 UI-480 UI-490: preview, buy and place using canonical commands', () => {
  const { state, ctx, city, tiles } = fixture();
  const ground = state.map.tiles[tiles.B!]!;
  const known = () => true;
  const rows = () => districtTiles(state, ctx, city, 'dist.campus', known);
  expect(rows()).toEqual(rows());
  const entry = rows().find(({ tile }) => tile === tiles.B)!;
  expect(entry.reason).toBeUndefined();
  expect(entry.buy).toMatchObject({ price: 200, validation: { ok: true }, claimOnly: false });
  expect(validateCommand(state, entry.command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_NOT_OWNED',
  });
  expect(applyCommand(state, entry.buy!.command, ctx).ok).toBe(true);
  expect(applyCommand(state, entry.command, ctx).ok).toBe(true);
  expect(ground.owner).toBe(0);
  expect(state.districts.byTile[tiles.B!]).toMatchObject({ type: 'dist.campus', complete: false });
  expect(
    applyCommand(state, { type: 'PurchaseTile', civ: 0, city: city.id, tile: tiles.D! }, ctx).ok,
  ).toBe(true);
  state.civs[0]!.gold = 0;
  expect(purchaseTiles(state, ctx, city, known).get(tiles.E!)).toMatchObject({
    claimOnly: true,
    validation: { ok: false, reason: 'ERR_CITY_NOT_ENOUGH_GOLD' },
  });
});

test('WP-077a-AC4 UI-490: a refused queue leaves the purchased tile and gold charge intact', async () => {
  const { state, ctx, city, tiles } = fixture();
  const entry = districtTiles(state, ctx, city, 'dist.campus', () => true).find(
    ({ tile }) => tile === tiles.B,
  )!;
  const order: string[] = [];
  const result = await submitPlacement(entry, async (command) => {
    order.push(command.type);
    if (command.type === 'SetQueue') state.tech.civs[0]!.known = [];
    const applied = applyCommand(state, command, ctx);
    if (command.type === 'SetQueue')
      expect(applied).toMatchObject({ ok: false, reason: 'ERR_DIST_NOT_UNLOCKED' });
    return applied.ok;
  });
  expect(result).toBe(false);
  expect(order).toEqual(['PurchaseTile', 'SetQueue']);
  expect(state.map.tiles[tiles.B!]!.owner).toBe(0);
  expect(state.civs[0]!.gold).toBe(800);
  expect(state.districts.byTile[tiles.B!]).toBeUndefined();
});

test('WP-077a UI-470 UI-490 review: districts replace, append or insert on placement', () => {
  const { state, ctx, city, tiles } = fixture();
  const warrior = { kind: 'unit', id: 'unit.warrior' } as const;
  const scout = { kind: 'unit', id: 'unit.scout' } as const;
  city.queue = [warrior, scout];
  const entry = districtTiles(state, ctx, city, 'dist.campus', () => true).find(
    ({ tile }) => tile === tiles.B,
  )!;
  const queue = (keys: Partial<Parameters<typeof queuePlacement>[4]>) =>
    queuePlacement(entry, state, ctx, city, {
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      ...keys,
    });
  expect(queue({}).command.items).toEqual([entry.item, scout]);
  expect(queue({ shiftKey: true }).command.items).toEqual([warrior, scout, entry.item]);
  expect(queue({ ctrlKey: true }).command.items).toEqual([entry.item, warrior, scout]);
  expect(queue({ metaKey: true }).command.items).toEqual([entry.item, warrior, scout]);
  city.queue = Array.from({ length: 5 }, () => warrior);
  expect(queue({ shiftKey: true }).reason).toBe('Queue full (5 / 5)');
  expect(queue({ metaKey: true }).reason).toBe('Queue full (5 / 5)');
});

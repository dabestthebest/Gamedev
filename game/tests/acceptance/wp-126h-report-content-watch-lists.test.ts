import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import { loadCollectors, type Record } from '#tools/sim/collectors.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const game = { majors: [], watch: [] } as unknown as Record;
const meta = { seq: 0, seenBy: [], turn: 50 };

async function rows(id: string, events: GameEvent[]) {
  return (await loadCollectors())
    .find((collector) => collector.id === id)!
    .collect(game, events, [], loadRuleset());
}

test('WP-126h-AC1 TEST-490: used and unused pantheons and district projects are reported', async () => {
  expect(
    await rows('reg', [{ ...meta, type: 'PantheonFounded', civ: 0, belief: 'bel.earth_spirits' }]),
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ metric: 'bel.earth_spirits: chosen', value: 1 }),
      expect.objectContaining({ metric: 'bel.sacred_path: chosen', value: 0 }),
      expect.objectContaining({ metric: 'proj.holy_site_prayers: started', value: 0 }),
    ]),
  );
});

test('WP-126h-AC2 TEST-490: only gold and faith recruitment count as patronage', async () => {
  const recruit = {
    ...meta,
    type: 'GreatPersonRecruited',
    civ: 0,
    person: 'person.euclid',
    unit: null,
  } as const;
  expect(
    await rows('gp', [
      { ...recruit, method: 'points' },
      { ...recruit, method: 'gold' },
      { ...recruit, method: 'faith' },
      { ...recruit, method: 'free' },
    ]),
  ).toContainEqual(
    expect.objectContaining({ metric: 'Patronage share of recruitments (%)', value: 50 }),
  );
});

test('WP-126h-AC3 TEST-490: wonder duration uses the placement for the completing city', async () => {
  const placement = {
    ...meta,
    type: 'WonderPlaced',
    city: 0,
    wonder: 'won.pyramids',
    tile: 12,
  } as const;
  expect(
    await rows('dist', [
      placement,
      { ...placement, city: 1, seq: 1, turn: 55 },
      { ...placement, type: 'WonderCompleted', civ: 0, seq: 2, turn: 59 },
    ]),
  ).toContainEqual(
    expect.objectContaining({
      metric: 'Median wonder build time from placement (turns)',
      value: 10,
    }),
  );
});

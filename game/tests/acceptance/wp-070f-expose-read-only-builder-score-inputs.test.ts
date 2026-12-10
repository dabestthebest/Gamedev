import { expect, test } from 'vitest';
import { applyCommand, hashState } from '#rules/api.ts';
import type { GameState } from '#rules/api.ts';
import { improvementTriggersEureka } from '#rules/tech/improvements/selectors.ts';
import { hasFreeResourceSlot } from '#rules/units/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

function researchOf(state: GameState): NonNullable<GameState['tech']['civs'][number]> {
  return (state.tech.civs[0] = {
    known: ['tech.mining'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  });
}

test('WP-070f-AC1 WP-070f-AC3 TECH-410 TECH-430: preview matches the improvement reaction without awarding a boost', () => {
  const { state, ctx, tiles, units } = makeState(['gAgB'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.builder' },
    },
    tiles: { B: { resource: 'res.iron', relief: 'hills' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const research = researchOf(state);
  const preview = () => improvementTriggersEureka(state, ctx, 0, tiles.B!, 'imp.mine');
  expect(preview()).toBe(false);
  research.known.push('tech.bronze_working');
  const before = hashState(state);
  expect(preview()).toBe(true);
  expect(preview()).toBe(true);
  expect(hashState(state)).toBe(before);
  research.boosted['tech.the_wheel'] = 30;
  research.known.push('tech.iron_working');
  expect(preview()).toBe(false);
  research.known.pop();
  const result = applyCommand(
    state,
    { type: 'BuildImprovement', civ: 0, unit: units.B!, improvement: 'imp.mine' },
    ctx,
  );
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'EurekaTriggered', tech: 'tech.iron_working' }),
    ]),
  });
  expect(preview()).toBe(false);
});

test('WP-070f-AC2 UNIT-930 UNIT-950: free slots count owned sources and existing holders', () => {
  const rules = withRules(testRuleset(), {
    'units.json': { 'unit.warrior': { resource: 'res.iron' } },
  });
  const { state, ctx, tiles } = makeState(['gWgI'], {
    rules,
    units: { W: { owner: 0, type: 'unit.warrior' } },
    tiles: { I: { resource: 'res.iron', improvement: 'imp.mine', relief: 'hills' } },
  });
  const hasSlot = () => hasFreeResourceSlot(state, ctx, 0, 'res.iron');
  expect(hasSlot()).toBe(false);
  state.map.tiles[tiles.I!]!.owner = 0;
  researchOf(state).known.push('tech.bronze_working');
  state.meta.strategicSlotsPerSource = 1;
  expect(hasSlot()).toBe(false);
  state.meta.strategicSlotsPerSource = 2;
  const before = hashState(state);
  expect(hasSlot()).toBe(true);
  expect(hasSlot()).toBe(true);
  expect(hasFreeResourceSlot(state, ctx, 0, 'res.wheat')).toBe(false);
  expect(hashState(state)).toBe(before);
});

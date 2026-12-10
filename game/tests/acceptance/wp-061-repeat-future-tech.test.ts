import { expect, test } from 'vitest';
import { applyCommand, availableResearch, researchCost } from '#rules/api.ts';
import type { TechId } from '#rules/state/ids.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-061-AC4 TECH-700 TECH-710 TECH-720: the last ordinary tech starts repeatable Future Tech', () => {
  const { state, ctx } = makeState(['g.']);
  const last = 'tech.rocketry';
  const future = 'tech.future_tech';
  const ordinary = (ctx.rules.order.tech as TechId[]).filter((id) => id !== future);
  expect(ordinary).toHaveLength(40);
  expect(ctx.rules.records[future]).toEqual({
    id: future,
    era: 'era.modern',
    col: 14,
    cost: 11100,
    unlocks: [],
  });
  const research = (state.tech.civs[0] = {
    known: ordinary.filter((id) => id !== last),
    queue: [last] as TechId[],
    progress: {},
    boosted: {},
    overflow: researchCostFor(last),
    lastScience: 0,
    lifetime: 0,
    futureTechs: 0,
  });

  function researchCostFor(tech: TechId) {
    return researchCost(state, ctx.rules, 0, tech)!;
  }
  function round() {
    return state.civs
      .filter(({ alive }) => alive)
      .flatMap(({ id: civ }) => {
        const result = applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx);
        if (!result.ok) throw new Error(result.reason);
        return result.events;
      });
  }

  expect(availableResearch(state, ctx.rules, 0)).toEqual([last]);
  expect(researchCost(state, ctx.rules, 0, future)).toBeUndefined();
  expect(applyCommand(state, { type: 'SetResearch', civ: 0, queue: [future] }, ctx).ok).toBe(false);
  expect(round()).toContainEqual(
    expect.objectContaining({ type: 'TechResearched', tech: last, civ: 0 }),
  );
  expect(availableResearch(state, ctx.rules, 0)).toEqual([future]);
  expect(research.queue).toEqual([future]);
  expect(applyCommand(state, { type: 'SetResearch', civ: 0, queue: [] }, ctx).ok).toBe(false);
  for (const [index, cost] of [11100, 12210, 13320].entries()) {
    expect(researchCostFor(future)).toBe(cost);
    research.overflow = cost;
    const events = round();
    expect(events.filter(({ type }) => type === 'TechResearched')).toEqual([]);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'FutureTechResearched', civ: 0, count: index + 1 }),
    );
    expect(research).toMatchObject({
      futureTechs: index + 1,
      queue: [future],
      overflow: 0,
      progress: {},
    });
  }
  expect(research.known).not.toContain(future);
});

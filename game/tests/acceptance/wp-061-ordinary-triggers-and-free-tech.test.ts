import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { TechId } from '#rules/state/ids.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

function fixture() {
  const { state, ctx, units } = makeState(['gS~.g.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const research = (state.tech.civs[0] = {
    known: [] as TechId[],
    queue: [] as TechId[],
    progress: {} as Record<TechId, number>,
    boosted: {} as Record<TechId, number>,
    overflow: 0,
    lastScience: 10,
    lifetime: 0,
    futureTechs: 0,
  });
  const scope = { tiles: [], civs: [0], global: false };
  const run = (emit: (tx: RulesContext<Ruleset>) => void) =>
    transact(state, ctx, SYSTEMS, emit, { logged: new Set(), depthMax: 8, deliver: true });
  return { state, ctx, units, research, scope, run };
}

test('WP-061-AC2 TECH-400 TECH-410 TECH-420 TECH-430: a coastal capital boosts and completes Sailing', () => {
  const { state, ctx, units, research, scope, run } = fixture();
  ctx.providedEffects = () => [
    {
      effect: { kind: 'eureka.pct', scope: 'civ', params: { pct: 10 }, when: [] },
      source: { kind: 'dedication', id: 'ded.free_inquiry', civ: 0, city: null },
    },
  ];
  research.queue.push('tech.pottery');
  research.progress['tech.sailing'] = 100;
  const result = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  if (!result.ok) throw new Error(result.reason);
  expect(
    result.events.filter(({ type }) => type === 'EurekaTriggered' || type === 'TechResearched'),
  ).toMatchObject([
    { type: 'EurekaTriggered', civ: 0, tech: 'tech.sailing', cause: 'trigger' },
    { type: 'TechResearched', civ: 0, tech: 'tech.sailing', cause: 'eureka' },
  ]);
  expect(research).toMatchObject({
    boosted: { 'tech.sailing': 40 },
    progress: {},
    overflow: 4,
    queue: ['tech.pottery'],
  });
  const city = state.cities[state.civs[0]!.capital!]!;
  expect(
    run((tx) => tx.emit({ type: 'CityFounded', civ: 0, city: city.id, tile: city.tile }, scope)),
  ).not.toContainEqual(expect.objectContaining({ type: 'EurekaTriggered' }));
});

test('WP-061-AC2 TECH-410: a validated policy eureka modifier is locked when the boost triggers', () => {
  const { state, ctx, units, research } = fixture();
  const policies = ['opener', 'a', 'b', 'c', 'd'].map((slot) => 'pol.fixture_' + slot);
  const tree = 'ptree.fixture';
  const bonus = { kind: 'eureka.pct', scope: 'civ', params: { pct: 10 }, when: [] };
  const rules = withRules(testRuleset(), {
    'policies.json': {
      [tree]: { policies, era: 3, finisher: { effects: [], grants: [] }, aiFocus: ['science'] },
      ...Object.fromEntries(
        policies.map((id, i) => [
          id,
          {
            tree,
            slot: ['opener', 'A', 'B', 'C', 'D'][i],
            requires: [],
            grants: [],
            effects: i === 4 ? [bonus] : [],
          },
        ]),
      ),
    },
  });
  const effects = rules.records[policies[4]!]!.effects as (typeof bonus)[];
  ctx.providedEffects = () =>
    effects.map((effect) => ({
      effect: { ...effect, scope: 'civ' },
      source: { kind: 'policy', id: policies[4]!, civ: 0, city: null },
    }));
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  expect(research.boosted['tech.sailing']).toBe(40);
  ctx.providedEffects = () => [];
  expect(research.boosted['tech.sailing']).toBe(40);
});

test('WP-061-AC4 TECH-600: free-tech grants prefer the queue, break cost ties by tree position, and never repeat Future Tech', () => {
  const { ctx, research, scope, run } = fixture();
  const grant = (freeTech: number) =>
    run((tx) =>
      tx.emit(
        {
          type: 'EffectGranted',
          target: { kind: 'civ', civ: 0 },
          effect: { kind: 'grant', scope: 'civ', params: { freeTech }, when: [] },
          source: { kind: 'policyTree', id: 'ptree.rationalism', civ: 0, city: null },
        },
        scope,
      ),
    );
  research.queue.push('tech.pottery');
  research.progress['tech.pottery'] = 55;
  expect(grant(2).filter(({ type }) => type === 'TechResearched')).toMatchObject([
    { type: 'TechResearched', civ: 0, tech: 'tech.pottery', cause: 'free' },
    { type: 'TechResearched', civ: 0, tech: 'tech.sailing', cause: 'free' },
  ]);
  expect(research).toMatchObject({ overflow: 55, queue: [], progress: {} });

  research.known = (ctx.rules.order.tech as TechId[]).filter(
    (id) => id !== 'tech.rocketry' && id !== 'tech.future_tech',
  );
  research.queue = ['tech.rocketry'];
  expect(
    grant(2).filter(({ type }) => type === 'TechResearched' || type === 'ResearchGranted'),
  ).toMatchObject([
    { type: 'TechResearched', civ: 0, tech: 'tech.rocketry', cause: 'free' },
    { type: 'ResearchGranted', civ: 0, amount: 3330, cause: 'free' },
  ]);
  expect(research).toMatchObject({ queue: ['tech.future_tech'], futureTechs: 0, overflow: 3385 });
});

test('WP-061-AC2 TECH-430 TECH-510: revealing Iron under a pillaged Mine triggers both resource eurekas in tree order', () => {
  const { state, research, scope, run } = fixture();
  Object.assign(state.map.tiles[0]!, {
    owner: 0,
    improvement: 'imp.mine',
    resource: 'res.iron',
    pillaged: true,
  });
  const improvement = run((tx) =>
    tx.emit(
      {
        type: 'ImprovementBuilt',
        tile: 0,
        civ: 0,
        improvement: 'imp.mine',
        unit: null,
      },
      scope,
    ),
  );
  expect(improvement.filter(({ type }) => type === 'EurekaTriggered')).toEqual([]);
  const revealed = run((tx) => {
    research.known.push('tech.bronze_working');
    tx.emit(
      { type: 'TechResearched', civ: 0, tech: 'tech.bronze_working', cause: 'research' },
      scope,
    );
  });
  expect(revealed.filter(({ type }) => type === 'EurekaTriggered')).toMatchObject([
    { civ: 0, tech: 'tech.the_wheel', cause: 'trigger' },
    { civ: 0, tech: 'tech.iron_working', cause: 'trigger' },
  ]);
  expect(research.boosted).toEqual({ 'tech.the_wheel': 30, 'tech.iron_working': 30 });
});

import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import {
  applyCommand,
  canAdopt,
  checkInvariants,
  createGame,
  cultureVictoryProgress,
  greatWorkSlotFor,
  greatWorksIn,
  legalCommands,
  policyCost,
  policyStates,
  slotsIn,
  turnsToNextPolicy,
} from '#rules/api.ts';
import { cultureOf } from '#rules/culture/grants.ts';
import type { GreatWork } from '#rules/culture/slice.ts';
import { transact } from '#rules/engine/transaction.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-075-AC1 WP-075-AC2 POL-400 POL-410 POL-430: grant free policy choices without adopting or spending culture', () => {
  const { state, ctx } = makeState(['g.g.g.']);
  const civ = 0;
  const scope = { tiles: [], civs: [civ], global: false };
  const grant = (freePolicy: number) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) =>
        tx.emit(
          {
            type: 'EffectGranted',
            target: { kind: 'civ', civ },
            effect: { kind: 'grant', scope: 'civ', params: { freePolicy }, when: [] },
            source: { kind: 'wonder', id: 'won.alhambra', civ, city: null },
          },
          scope,
        ),
      { logged: new Set(), depthMax: 4, deliver: true },
    ).filter(({ type }) => type === 'PolicyAffordable');

  expect(grant(-1)).toEqual([]);
  expect(state.culture.civs[civ]).toBeUndefined();
  expect(grant(1)).toMatchObject([{ type: 'PolicyAffordable', civ }]);
  expect(grant(1)).toEqual([]);
  const pool = state.culture.civs[civ]!;
  expect(pool).toMatchObject({ freePolicies: 2, policies: [], culture: 0, lifetime: 0 });
  expect(legalCommands(state, civ, ctx).filter(({ type }) => type === 'AdoptPolicy')).toEqual([
    { type: 'AdoptPolicy', civ, policy: 'pol.tradition_opener' },
    { type: 'AdoptPolicy', civ, policy: 'pol.liberty_opener' },
  ]);
  expect(
    applyCommand(state, { type: 'AdoptPolicy', civ, policy: 'pol.liberty_opener' }, ctx),
  ).toMatchObject({
    ok: true,
    events: [{ type: 'PolicyAdopted', civ, policy: 'pol.liberty_opener', free: true }],
  });
  expect(pool).toMatchObject({
    freePolicies: 1,
    policies: ['pol.liberty_opener'],
    culture: 0,
    lifetime: 0,
  });
  expectInvariants(state, ctx);
});

test('WP-075-AC3 WP-075-AC4 POL-800: new games initialize every major deterministically', () => {
  const { state: fixture, ctx } = makeState(['g.g.g.']);
  const setup = {
    ...fixture.meta.setup,
    mapSize: 'mapsize.small' as const,
    players: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea', human: false },
    ] as const,
  };
  const run = () => createGame({ ...setup, players: [...setup.players] }, ctx).state;
  const state = run();
  const empty = { culture: 0, lifetime: 0, freePolicies: 0, policies: [], treesCompleted: [] };
  expect(state.culture).toEqual({ civs: { 0: empty, 1: empty }, greatWorks: {} });
  expect(state.culture.civs[0]!.policies).not.toBe(state.culture.civs[1]!.policies);
  expect(state.culture).toEqual(run().culture);
  expectInvariants(state, ctx);
});

test('WP-075-AC3 WP-075-AC6 POL-420 POL-820: selector reasons, income forecast and policy count follow live adoption', () => {
  const { state, ctx, units } = makeState(['gAg.g.'], {
    gold: { 0: 5000 },
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  const civ = 0;
  const status = (id: string) =>
    policyStates(state, ctx, civ).find(({ policy }) => policy === id)?.state;
  expect(policyStates(state, ctx, civ)).toHaveLength(30);
  expect(status('pol.tradition_opener')).toBe('ERR_POL_CULTURE');
  expect(status('pol.tradition_landed_elite')).toBe('ERR_POL_REQUIRES');
  expect(status('pol.commerce_opener')).toBe('ERR_POL_TREE_LOCKED');
  expect(turnsToNextPolicy(state, ctx, civ)).toBeNull();
  expect(applyCommand(state, { type: 'FoundCity', civ, unit: units.A! }, ctx).ok).toBe(true);
  const city = state.civs[civ]!.capital!;
  expect(
    applyCommand(
      state,
      {
        type: 'PurchaseItem',
        civ,
        city,
        item: { kind: 'building', id: 'bld.monument' },
        currency: 'gold',
      },
      ctx,
    ).ok,
  ).toBe(true);
  const pool = cultureOf(state, civ);
  pool.culture = pool.lifetime = 155;
  expect(policyCost(state, ctx, civ).total).toBe(200);
  expect(turnsToNextPolicy(state, ctx, civ)).toBe(2);
  pool.freePolicies = 1;
  expect(canAdopt(state, ctx, civ)).toBe(true);
  expect(turnsToNextPolicy(state, ctx, civ)).toBe(0);
  expect(status('pol.tradition_opener')).toBe('adoptable');
  expect(
    applyCommand(state, { type: 'AdoptPolicy', civ, policy: 'pol.tradition_opener' }, ctx).ok,
  ).toBe(true);
  expect(status('pol.tradition_opener')).toBe('adopted');
  expect(status('pol.tradition_legalism')).toBe('ERR_POL_DEFERRED');
  expect(policyCost(state, ctx, civ).total).toBe(300);
  expect(pool.culture).toBe(155);
  expect(cultureVictoryProgress(state, ctx, civ)).toEqual({
    policies: 1,
    required: 20,
    eraMet: false,
    utopia: null,
  });
  const utopia = { kind: 'project', id: 'proj.utopia' } as const;
  expect(
    applyCommand(state, { type: 'SetQueue', civ, city, items: [utopia], repeat: false }, ctx),
  ).toMatchObject({
    ok: false,
    reason: 'ERR_POL_UTOPIA_POLICIES',
    params: { adopted: 1, required: 20 },
  });
  state.cities[city]!.progress['project:proj.utopia'] = 4480;
  expect(cultureVictoryProgress(state, ctx, civ)?.utopia).toEqual({
    city,
    progress: 4480,
    cost: 4500,
    turnsLeft: null,
  });
  state.cities[city]!.queue = [utopia];
  expect(cultureVictoryProgress(state, ctx, civ)?.utopia).toEqual({
    city,
    progress: 4480,
    cost: 4500,
    turnsLeft: 1,
  });
  expectInvariants(state, ctx);
});

test('WP-075-AC3 POL-810 POL-830: tree completion records the finisher and informs met majors', () => {
  const { state, ctx } = makeState(['g.g.g.'], {
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
  });
  const tree = 'ptree.liberty';
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      [tree]: { ...ctx.rules.records[tree]!, finisher: { effects: [], grants: [] } },
    },
  };
  const fixtureContext = { ...ctx, rules };
  state.diplomacy.pairs['0:1'] = {
    met: 1,
    status: 'peace',
    war: null,
    peaceTreatyUntil: null,
    lastPeaceTurn: null,
    friendship: null,
    defensivePact: null,
    alliance: null,
    treatyEndedTurn: null,
    treatyEndedBy: null,
  };
  const pool = cultureOf(state, 0);
  pool.policies = [
    'pol.liberty_opener',
    'pol.liberty_collective_rule',
    'pol.liberty_citizenship',
    'pol.liberty_representation',
  ];
  pool.freePolicies = 1;
  const result = applyCommand(
    state,
    { type: 'AdoptPolicy', civ: 0, policy: 'pol.liberty_republic' },
    fixtureContext,
  );
  if (!result.ok) throw new Error(result.reason);
  expect(result.events).toMatchObject([
    { type: 'PolicyAdopted', free: true, seenBy: [0] },
    { type: 'PolicyTreeCompleted', tree, seenBy: [0, 1] },
    { type: 'MomentEarned', moment: 'moment.policy_tree_completed', subject: tree, seenBy: [0, 1] },
  ]);
  expect(pool.treesCompleted).toEqual([tree]);
  expectInvariants(state, fixtureContext);
});

test('WP-075-AC3 WP-075-AC5 POL-830: invalid adoption order, locked trees and incorrect completion history are rejected', () => {
  const { state, ctx } = makeState(['g.g.g.']);
  const pool = cultureOf(state, 0);
  const codes = () =>
    checkInvariants(state, ctx)
      .filter(({ system }) => system === 'culture')
      .map(({ code }) => code);
  pool.policies = [
    'pol.tradition_landed_elite',
    'pol.tradition_opener',
    'pol.tradition_opener',
    'pol.rationalism_opener',
  ];
  pool.freePolicies = -1;
  pool.treesCompleted = ['ptree.tradition'];
  state.stats[0] = { 'abilities.legalism_monuments': 4 };
  expect(codes()).toEqual([
    'CULTURE_BALANCE',
    'CULTURE_POLICY',
    'CULTURE_POLICY',
    'CULTURE_POLICY',
    'CULTURE_TREES',
    'CULTURE_LEGALISM',
  ]);
  pool.policies = ['pol.tradition_opener', 'pol.tradition_landed_elite'];
  pool.freePolicies = 0;
  pool.treesCompleted = [];
  state.stats[0]['abilities.legalism_monuments'] = 3;
  expect(codes()).toEqual([]);
});

test('WP-075-AC3 WP-075-AC5 POL-820 POL-830: occupied slots persist through pillage and reject overcapacity', () => {
  const { state, ctx, tiles, units } = makeState(['gAg.g.'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  const building = 'bld.monument';
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      [building]: { ...ctx.rules.records[building]!, greatWorkSlots: ['art'] },
    },
  };
  const fixtureContext = { ...ctx, rules };
  expect(
    applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, fixtureContext).ok,
  ).toBe(true);
  const city = state.civs[0]!.capital!;
  const tile = tiles.A!;
  const district = state.districts.byTile[tile]!;
  district.buildings.push({ id: building, builtAs: building, pillaged: false, turn: 1 });
  expect(greatWorkSlotFor(state, rules, city)).toBe(building);
  const work: GreatWork = {
    id: state.meta.nextId++,
    person: 'person.test_artist',
    city,
    tile,
    building,
    owner: 0,
    created: 1,
  };
  state.culture.greatWorks[work.id] = work;
  expect(greatWorksIn(state, city)).toEqual([work]);
  expect(greatWorkSlotFor(state, rules, city)).toBeNull();
  district.buildings.find(({ id }) => id === building)!.pillaged = true;
  expect(slotsIn(state, rules, city)).toEqual([
    { building, slots: 1, works: [work], active: false },
  ]);
  expectInvariants(state, fixtureContext);
  const excess = { ...work, id: state.meta.nextId++ };
  state.culture.greatWorks[excess.id] = excess;
  expect(checkInvariants(state, fixtureContext)).toMatchObject([{ code: 'CULTURE_GREAT_WORK' }]);
  delete state.culture.greatWorks[excess.id];
  district.buildings = district.buildings.filter(({ id }) => id !== building);
  expect(checkInvariants(state, fixtureContext)).toMatchObject([{ code: 'CULTURE_GREAT_WORK' }]);
});

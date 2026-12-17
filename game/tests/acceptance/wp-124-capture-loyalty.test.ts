import { expect, test } from 'vitest';
import { resolveCaptures } from '#ai/capture.ts';
import { protectLoyaltyGarrisons } from '#ai/loyalty.ts';
import { planCivTurn } from '#ai/plan.ts';
import { planLoyaltyAmenities, purchaseBudget } from '#ai/civicEconomy.ts';
import { aiView } from '#ai/view.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import {
  applyCommand,
  captureLoyaltyPreview,
  hashState,
  loyaltyOf,
  validateCommand,
} from '#rules/api.ts';
import { cultureOf } from '#rules/culture/grants.ts';
import type { Command } from '#rules/api.ts';
import { createCityStateCity, foundCity } from '#rules/cities/founding.ts';
import { heldEnvoysBeforeConquest } from '#rules/citystates/diplomacy.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialVisibility, revealTiles } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

const captor = 1;

test('WP-124i-AC3 AI-800 AI-820: the turn saves the gift cooldown', () => {
  const { state, ctx } = fixture(5, 100);
  state.diplomacy.pairs['0:1']!.met = 1;
  state.diplomacy.views['1>0']!.modifiers.push({
    key: 'attitude.kept_promise',
    value: 150,
    since: 30,
    expires: null,
    decayPerTurn: 0,
  });
  const commands = planCivTurn(state, captor, ctx);
  expect(commands).toContainEqual(
    expect.objectContaining({
      type: 'Propose',
      to: 0,
      terms: expect.objectContaining({
        kind: 'deal',
        take: [],
        give: [expect.objectContaining({ kind: 'gold' })],
      }),
    }),
  );
  expect(state.ai[captor]?.timers['gift.0']).toBe(60);
});

function fixture(gap = 5, gold = 0) {
  const { state, ctx, units, tiles } = makeState(
    ['gAgEg.' + 'g.'.repeat(gap - 3) + 'gXgWg.g.g.gBg.g.g.g.gS'],
    {
      turn: 30,
      civs: [
        { civType: 'civ.rome', human: true },
        { civType: 'civ.korea' },
        { kind: 'cityState', cityStateType: 'cs.geneva' },
      ],
      gold: { [captor]: gold },
      units: {
        A: { owner: captor, type: 'unit.settler' },
        X: { owner: 0, type: 'unit.settler' },
        B: { owner: 0, type: 'unit.settler' },
        W: { owner: captor, type: 'unit.warrior' },
        E: { owner: 0, type: 'unit.warrior' },
      },
    },
  );
  for (const [label, civ] of [
    ['A', captor],
    ['B', 0],
    ['X', 0],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ ? 'ai' : 'player';
    const command = { type: 'FoundCity', civ, unit: units[label]! } as const;
    if (label === 'X' && gap === 3)
      transact(state, ctx, SYSTEMS, (tx) => foundCity.apply(state, command, tx), {
        logged: new Set(),
        depthMax: 16,
        deliver: true,
      });
    else expect(applyCommand(state, command, ctx)).toMatchObject({ ok: true });
  }
  state.meta.activeCiv = captor;
  state.meta.phase = 'ai';
  const at = (label: string) => state.cities[state.map.tiles[tiles[label]!]!.city!]!;
  const city = at('X');
  const capture = (target = city) =>
    transact(state, ctx, SYSTEMS, (tx) => transferCity(state, tx, target, captor, 'captured'), {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    });
  const resolve = () => {
    const actions: Command[] = [];
    resolveCaptures(state, ctx, captor, aiView(state, captor, ctx), (cmd) => {
      if (!applyCommand(state, cmd, ctx).ok) return false;
      actions.push(cmd);
      return true;
    });
    return actions;
  };
  const warn = (seenBy = [captor], turn = state.meta.turn - 1) =>
    state.log.entries.push({
      type: 'LoyaltyWarning',
      city: city.id,
      turnsToRevolt: 2,
      turn,
      seenBy,
      seq: state.log.nextSeq++,
    });
  return {
    state,
    ctx,
    city,
    capital: at('A'),
    rival: at('B'),
    capture,
    resolve,
    warn,
    unit: units.W!,
    stateTile: tiles.S!,
  };
}

test.each([
  { gap: 3, before: 3, choice: 'raze' },
  { gap: 3, before: 4, choice: 'keep' },
  { gap: 5, before: 3, choice: 'keep' },
] as const)(
  'WP-124-AC2 AI-690: at distance $gap and pre-capture population $before choose $choice',
  ({ gap, before, choice }) => {
    const { state, ctx, city, capture, resolve } = fixture(gap);
    city.population = before;
    capture();
    expect(city.population).toBe(Math.floor(before * 0.75));
    expect(captureLoyaltyPreview(state, ctx, city.id, captor)!.changeGarrisoned).toBeGreaterThan(
      -50,
    );
    expect(resolve()).toEqual([{ type: 'ResolveCapture', civ: captor, city: city.id, choice }]);
  },
);

test('WP-124-AC2 AI-690: an original capital cannot be razed', () => {
  const { state, city, capture, resolve } = fixture(3);
  state.civs[0]!.originalCapital = city.id;
  capture();
  expect(resolve()).toEqual([]);
  expect(city).toMatchObject({ owner: captor, captureChoice: null });
});

test.each([
  { seenBy: [captor], age: 1, buy: true },
  { seenBy: [0], age: 1, buy: false },
  { seenBy: [captor], age: 2, buy: false },
])(
  'WP-124-AC3 AI-700: warning with recipients $seenBy and age $age buys Monument: $buy',
  ({ seenBy, age, buy }) => {
    const { state, ctx, city, capture, resolve, warn } = fixture(5, 210);
    capture();
    resolve();
    warn(seenBy, state.meta.turn - age);
    const commands = planCivTurn(state, captor, ctx);
    const purchases = commands.filter(({ type }) => type === 'PurchaseItem');
    const monument = {
      type: 'PurchaseItem',
      civ: captor,
      city: city.id,
      item: { kind: 'building', id: 'bld.monument' },
      currency: 'gold',
    };
    if (buy) {
      expect(purchases[0]).toEqual(monument);
      expect(state.civs[captor]!.gold).toBeLessThan(400);
    } else {
      expect(purchases).not.toContainEqual(monument);
    }
  },
);

test('WP-124-AC3 AI-700 LOY-910: a real round warning is delivered privately and read next turn', () => {
  const { state, ctx, city, rival, capture, resolve } = fixture();
  capture();
  resolve();
  rival.population = 20;
  state.loyalty.cities[city.id]!.value = 200;
  expect(loyaltyOf(state, ctx, city.id)!.change.total).toBeLessThan(0);
  const round = state.meta.turn;
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      ROUND_STEPS.loyalty(state, tx);
      ROUND_STEPS.advance(state, tx);
    },
    { logged: new Set(['LoyaltyWarning']), depthMax: 16, deliver: true },
  );
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'LoyaltyWarning',
      city: city.id,
      turn: round,
      seenBy: [captor],
    }),
  );
  expect([...aiView(state, captor, ctx).loyaltyWarnings()]).toEqual([city.id]);
  expect([...aiView(state, 0, ctx).loyaltyWarnings()]).toEqual([]);
});

test('WP-124-AC3 AI-700: a field unit moves to garrison a city with negative loyalty', () => {
  const { state, ctx, city, rival, unit, capture, resolve } = fixture();
  capture();
  resolve();
  rival.population = 20;
  expect(loyaltyOf(state, ctx, city.id)!.change.total).toBeLessThan(0);
  expect(planCivTurn(state, captor, ctx)).toContainEqual(
    expect.objectContaining({
      type: 'MoveUnit',
      civ: captor,
      unit,
      path: expect.arrayContaining([city.tile]),
    }),
  );
  expect(state.units[unit]?.tile).toBe(city.tile);
});

test.each([
  { homePopulation: 2, rivalPopulation: 14, change: -20, choice: 'keep' },
  { homePopulation: 1, rivalPopulation: 14, change: -40, choice: 'keep' },
  { homePopulation: 1, rivalPopulation: 15, change: -50, choice: 'raze' },
] as const)(
  'WP-124-AC2 AI-690: projected change $change chooses $choice',
  ({ homePopulation, rivalPopulation, change, choice }) => {
    const { state, ctx, city, capital, rival, capture, resolve } = fixture();
    city.population = 3;
    capital.population = homePopulation;
    rival.population = rivalPopulation;
    transact(state, ctx, SYSTEMS, (tx) => revealTiles(state, tx, captor, [rival.tile]), {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    });
    capture();
    expect(captureLoyaltyPreview(state, ctx, city.id, captor)?.changeGarrisoned).toBe(change);
    expect(resolve()).toContainEqual({
      type: 'ResolveCapture',
      civ: captor,
      city: city.id,
      choice,
    });
  },
);

test.each([
  { snapshot: 0, choice: 'keep' },
  { snapshot: 1, choice: 'liberate' },
] as const)(
  'WP-124-AC2 AI-690 CS-900: $snapshot envoy before conquest chooses $choice',
  ({ snapshot, choice }) => {
    const { state, ctx, stateTile, capture, resolve } = fixture();
    const cs = 2;
    const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
      transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 16, deliver: true });
    run((tx) => createCityStateCity(state, tx, cs, stateTile, []));
    const city = state.cities[state.civs[cs]!.capital!]!;
    state.cityStates.states[cs] = {
      city: city.id,
      type: 'cs.geneva',
      envoys: { [captor]: snapshot },
      suzerain: null,
      quests: {},
      firstMet: captor,
      questEmptied: {},
      directWars: [],
      envoysAtConquest: {},
      levy: null,
      levyReadyTurn: 0,
    };
    run((tx) => transferCity(state, tx, city, 0, 'captured'));
    expect(heldEnvoysBeforeConquest(state, cs, captor)).toBe(snapshot);
    expect(state.cityStates.states[cs]!.envoys[captor] ?? 0).toBe(0);
    capture(city);
    expect(resolve()).toContainEqual({
      type: 'ResolveCapture',
      civ: captor,
      city: city.id,
      choice,
    });
    expect(city.owner).toBe(choice === 'liberate' ? cs : captor);
  },
);

function declareWar({ state, ctx }: ReturnType<typeof fixture>) {
  state.diplomacy.pairs['0:1']!.met = 1;
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: captor }, ctx)).toMatchObject({
    ok: true,
  });
  state.meta.activeCiv = captor;
  state.meta.phase = 'ai';
}

test('WP-124-AC3 AI-330 AI-700: do not buy an emergency garrison that cannot enter the center', () => {
  const f = fixture(5, 210);
  const { state, ctx, city, capital, unit, capture, resolve, warn } = f;
  capture();
  resolve();
  declareWar(f);
  state.units[unit]!.type = 'unit.archer';
  state.units[unit]!.tile = city.tile;
  Object.values(state.units).find(({ owner }) => owner === 0)!.tile = city.tile + 1;
  initialVisibility(state, ctx);
  warn();
  const threat = aiView(state, captor, ctx).strategy().threat;
  expect(threat).toContainEqual({ city: city.id, threatened: true });
  expect(threat).toContainEqual({ city: capital.id, threatened: false });
  const commands = planCivTurn(state, captor, ctx);
  expect(commands.filter(({ type }) => type === 'PurchaseItem')).toEqual([
    {
      type: 'PurchaseItem',
      civ: captor,
      city: city.id,
      item: { kind: 'building', id: 'bld.monument' },
      currency: 'gold',
    },
  ]);
});

test('WP-124-AC3 AI-700: keep the garrison when it is preventing a decline', () => {
  const { state, ctx, city, rival, capital, unit, capture, resolve } = fixture();
  city.population = 3;
  capital.population = 2;
  rival.population = 12;
  capture();
  resolve();
  const soldier = state.units[unit]!;
  expect(loyaltyOf(state, ctx, city.id)!.change.total).toBeLessThan(0);
  soldier.tile = city.tile;
  expect(loyaltyOf(state, ctx, city.id)!.change.total).toBeGreaterThanOrEqual(0);
  const command = { type: 'DisbandUnit', civ: captor, unit } as const;
  expect(validateCommand(state, command, ctx).ok).toBe(true);
  expect(
    protectLoyaltyGarrisons(
      state,
      ctx,
      captor,
      new Set(),
      (cmd) => applyCommand(state, cmd, ctx).ok,
    )(command),
  ).toBe(false);
});

test('WP-124-AC3 AI-700: retain a defender whose Military Caste amenity prevents loyalty decline', () => {
  const { state, ctx, city, rival, capital, unit, capture, resolve } = fixture();
  city.population = 4;
  capital.population = 2;
  rival.population = 12;
  capture();
  resolve();
  cultureOf(state, captor).policies.push(
    'pol.honor_opener',
    'pol.honor_warrior_code',
    'pol.honor_military_caste',
  );
  const ungarrisoned = loyaltyOf(state, ctx, city.id)!.change.total;
  expect(ungarrisoned).toBeLessThan(0);
  state.units[unit]!.tile = city.tile;
  expect(loyaltyOf(state, ctx, city.id)!.change.total).toBeGreaterThanOrEqual(0);
  const before = hashState(state);
  const command = { type: 'DisbandUnit', civ: captor, unit } as const;
  expect(validateCommand(state, command, ctx).ok).toBe(true);
  expect(
    protectLoyaltyGarrisons(
      state,
      ctx,
      captor,
      new Set(),
      (cmd) => applyCommand(state, cmd, ctx).ok,
    )(command),
  ).toBe(false);
  expect(loyaltyOf(state, ctx, city.id, unit)!.change.total).toBe(ungarrisoned);
  expect(hashState(state)).toBe(before);
});

test('WP-124-AC3 AI-330 AI-420 AI-700: buy the planned Entertainment Complex site before queueing it', () => {
  const { state, ctx, city, capture, resolve } = fixture(5, 210);
  capture();
  resolve();
  city.population = 10;
  state.tech.civs[captor] = {
    known: ['tech.horseback_riding'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const tile = city.tile + 2;
  expect(state.map.tiles[tile]!.owner).toBeNull();
  expect(
    validateCommand(state, { type: 'PurchaseTile', civ: captor, city: city.id, tile }, ctx).ok,
  ).toBe(true);
  const dispatched: Command[] = [];
  const attempt = (cmd: Command) => {
    if (!applyCommand(state, cmd, ctx).ok) return false;
    dispatched.push(cmd);
    return true;
  };
  planLoyaltyAmenities(
    state,
    ctx,
    [city],
    new Set([city.id]),
    {
      [city.id]: { [tile]: 'dist.entertainment_complex' },
    },
    null,
    attempt,
    purchaseBudget(ctx.rules, attempt),
  );
  expect(city.queue).toEqual([{ kind: 'district', id: 'dist.entertainment_complex', tile }]);
  expect(dispatched.map(({ type }) => type)).toEqual(['PurchaseTile', 'SetQueue']);
});

test('WP-124-AC3 AI-330 AI-700: emergency garrison goes before the warning Monument', () => {
  const f = fixture(5, 330);
  const { state, ctx, city, capital, capture, resolve, warn, unit } = f;
  capture();
  resolve();
  state.units[unit]!.tile = city.tile;
  declareWar(f);
  warn();
  expect(aiView(state, captor, ctx).strategy().threat).toContainEqual({
    city: capital.id,
    threatened: true,
  });
  expect(planCivTurn(state, captor, ctx).filter(({ type }) => type === 'PurchaseItem')).toEqual([
    {
      type: 'PurchaseItem',
      civ: captor,
      city: capital.id,
      item: { kind: 'unit', id: 'unit.warrior' },
      currency: 'gold',
    },
    {
      type: 'PurchaseItem',
      civ: captor,
      city: city.id,
      item: { kind: 'building', id: 'bld.monument' },
      currency: 'gold',
    },
  ]);
});

test('WP-124-AC3 AI-420 AI-700: a warned city with a Monument plans an amenity fix before moving a garrison', () => {
  const { state, ctx, city, rival, unit, capture, resolve, warn } = fixture();
  capture();
  resolve();
  city.population = 10;
  rival.population = 25;
  state.tech.civs[captor] = {
    known: ['tech.horseback_riding'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  state.districts.byTile[city.tile]!.buildings.push({
    id: 'bld.monument',
    builtAs: 'bld.monument',
    pillaged: false,
    turn: 1,
  });
  const tile = city.tile - 1;
  state.districts.byTile[tile] = {
    ...state.districts.byTile[city.tile]!,
    tile,
    type: 'dist.entertainment_complex',
    builtAs: 'dist.entertainment_complex',
    buildings: [],
  };
  warn();
  const commands = planCivTurn(state, captor, ctx);
  const arena = commands.findIndex(
    (cmd) =>
      cmd.type === 'SetQueue' &&
      cmd.city === city.id &&
      cmd.items[0]?.kind === 'building' &&
      cmd.items[0].id === 'bld.arena',
  );
  const garrison = commands.findIndex(
    (cmd) => cmd.type === 'MoveUnit' && cmd.unit === unit && cmd.path.at(-1) === city.tile,
  );
  expect(arena).toBeGreaterThanOrEqual(0);
  expect(garrison).toBeGreaterThan(arena);
});

test.each([true, false])(
  'WP-124-AC3 AI-700: the AI retains a garrison under occupation: %s',
  (occupied) => {
    const f = fixture();
    const { state, ctx, city, rival, unit, capture, resolve } = f;
    if (occupied) declareWar(f);
    else rival.population = 20;
    capture();
    resolve();
    state.units[unit]!.tile = city.tile;
    const loyalty = loyaltyOf(state, ctx, city.id)!;
    expect(loyalty.occupied).toBe(occupied);
    if (!occupied) expect(loyalty.change.total).toBeLessThan(0);
    const command = { type: 'DisbandUnit', civ: captor, unit } as const;
    expect(validateCommand(state, command, ctx).ok).toBe(true);
    const submit = protectLoyaltyGarrisons(
      state,
      ctx,
      captor,
      new Set(),
      (command) => applyCommand(state, command, ctx).ok,
    );
    expect(submit(command)).toBe(false);
    expect(state.units[unit]?.tile).toBe(city.tile);
  },
);

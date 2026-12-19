import { expect, test } from 'vitest';
import { classifyNotificationEvents } from '#client/ui/notificationClassification.ts';
import { notificationEvents } from '#client/ui/notificationEvents.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import type { GameEvent, GameState } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { beginWar } from '#rules/diplomacy/warLifecycle.ts';
import { settlePressure } from '#rules/religion/pressure.ts';
import { makeState } from '#tests/support/makeState.ts';

const cityName = (city: GameState['cities'][number]) => city.customName!;

test('WP-121 UI-690: a defensive pact joining a war alerts the player', () => {
  const { state, ctx } = fixture();
  const event = {
    type: 'WarDeclared',
    aggressor: 1,
    target: 2,
    casusBelli: 'casus.surprise',
    joined: [0],
    reason: null,
    seq: 1,
    turn: 5,
    seenBy: [0, 1, 2],
  } satisfies GameEvent;
  expect(notificationEvents([event], state, 0, cityName, {}, ctx)).toMatchObject([
    { kind: 'warJoined', level: 'popup', target: { screen: 'leader', id: 1 } },
  ]);
});

test.each(['alliance', 'defensivePact'] as const)(
  'WP-121 UI-690: an attack on a %s partner alerts a neutral player, including on load',
  (kind) => {
    const { state, ctx } = fixture();
    const pair = addPair(state, pairKey(0, 2));
    pair.met = 1;
    if (kind === 'alliance')
      pair.alliance = {
        since: 1,
        level: 1,
        points: 0,
        endsTurn: null,
        noticeBy: null,
        lastEurekaTurn: null,
      };
    else pair.defensivePact = { since: 1, until: null, noticeBy: null };
    const war = {
      type: 'WarDeclared',
      aggressor: 1,
      target: 2,
      casusBelli: 'casus.surprise',
      joined: [],
      reason: null,
      seq: 10,
      turn: 5,
      seenBy: [0, 1, 2],
    } satisfies GameEvent;
    const alert = { kind: 'warJoined', level: 'popup', target: { screen: 'leader', id: 1 } };
    expect(notificationEvents([war], state, 0, cityName, {}, ctx)).toMatchObject([alert]);

    pair[kind] = null;
    const ended = {
      type: 'TreatyEnded',
      a: 2,
      b: 0,
      kind,
      cause: 'cancelled',
      seq: 11,
      turn: 5,
      seenBy: [0, 2],
    } satisfies GameEvent;
    const history = (events: GameEvent[]) =>
      notificationEvents(events, state, 0, cityName, {}, ctx, { history: true }).find(
        ({ seq }) => seq === war.seq,
      );
    expect(history([war, ended])).toMatchObject(alert);
    expect(history([{ ...ended, seq: 9 }, war])).toMatchObject({ kind: 'worldNews' });
  },
);

test('WP-121 UI-690: a saved pending capture dialog suppresses the city gained notice', () => {
  const { state, ctx, destination } = fixture();
  const event = {
    type: 'CityTransferred',
    city: destination,
    from: 1,
    to: 0,
    how: 'captured',
    originalCapital: false,
    seq: 1,
    turn: 5,
    seenBy: [0, 1],
  } satisfies GameEvent;
  const city = state.cities[destination]!;
  city.owner = 0;
  city.acquired = { how: 'captured', turn: 5, from: 1 };
  city.captureChoice = { captor: 0, from: 1, options: ['keep', 'raze'] };
  const project = (events: GameEvent[]) =>
    classifyNotificationEvents(events, state, 0, cityName, ctx, { history: true });
  expect(project([event])).toEqual([]);
  city.captureChoice = null;
  expect(
    project([
      event,
      {
        type: 'CaptureChoiceRequired',
        city: destination,
        civ: 0,
        options: ['keep', 'raze'],
        seq: 2,
        turn: 5,
        seenBy: [0, 1],
      },
    ]),
  ).toEqual([]);
  expect(project([event])).toMatchObject([{ kind: 'cityGained' }]);
});

test('WP-121 UI-690: only the wonder the player was racing for escalates', () => {
  const { state, ctx, origin, destination, tiles } = fixture();
  const wonder = {
    type: 'WonderCompleted',
    city: destination,
    wonder: 'won.pyramids',
    tile: tiles.B!,
    civ: 1,
    turn: 5,
    seq: 1,
    seenBy: [0, 1],
  } satisfies GameEvent;
  const notices = classifyNotificationEvents(
    [
      wonder,
      {
        type: 'WonderLost',
        city: origin,
        wonder: wonder.wonder,
        to: 1,
        refund: 10,
        turn: 5,
        seq: 2,
        seenBy: [0],
      },
      { ...wonder, wonder: 'won.stonehenge', seq: 3 },
    ],
    state,
    0,
    cityName,
    ctx,
  );
  expect(
    notices.filter(({ kind }) => kind === 'wonderCompleted').map(({ escalated }) => escalated),
  ).toEqual([true, undefined]);
});

test('WP-121 UI-690: city sacking uses the same logged event for delivery and load', () => {
  const { state, ctx, origin, units } = fixture();
  const sack = {
    type: 'CitySacked',
    city: origin,
    by: 1,
    goldLost: 10,
    populationLost: 1,
    turn: 5,
    seq: 2,
    seenBy: [0, 1],
  } satisfies GameEvent;
  const trigger = {
    type: 'SackTriggered',
    city: origin,
    unit: units.X!,
    turn: 5,
    seq: 1,
    seenBy: [0, 1],
  } satisfies GameEvent;
  const saved = classifyNotificationEvents([sack], state, 0, cityName, ctx, { history: true });
  expect(saved).toMatchObject([{ kind: 'citySacked', seq: 2 }]);
  expect(classifyNotificationEvents([trigger, sack], state, 0, cityName, ctx)).toEqual(saved);
});

test('WP-121 UI-690: cooldown expiry survives round settlement and load', () => {
  const { state, ctx, origin } = fixture();
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  const record = state.religion.cities[origin]!;
  record.pressure['religion.buddhism'] = 100;
  state.civs[0]!.faith = 10000;
  expect(applyCommand(state, { type: 'LaunchInquisition', civ: 0, city: origin }, ctx).ok).toBe(
    true,
  );
  const turn = record.inquisitionReadyTurn!;
  state.meta.turn = turn - 1;
  settlePressure(state, ctx);
  expect(record.inquisitionReadyTurn).toBeNull();
  state.meta.turn = turn;
  const started: GameEvent = { type: 'TurnStarted', turn, seenBy: [0, 1], seq: 100 };
  for (const notices of [
    classifyNotificationEvents([started], state, 0, cityName, ctx),
    classifyNotificationEvents([], state, 0, cityName, ctx, { checks: true }),
  ])
    expect(notices).toContainEqual(expect.objectContaining({ kind: 'inquisitionReady', turn }));
  state.meta.turn++;
  state.log.entries.push(started);
  expect(
    classifyNotificationEvents(state.log.entries, state, 0, cityName, ctx, { history: true }),
  ).toContainEqual(expect.objectContaining({ kind: 'inquisitionReady', turn, seq: started.seq }));
  expect(
    classifyNotificationEvents([], state, 0, cityName, ctx, { checks: true }),
  ).not.toContainEqual(expect.objectContaining({ kind: 'inquisitionReady' }));
});

function fixture() {
  const { state, ctx, units, tiles } = makeState(['gAg.gXg.gBg.'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      X: { owner: 1, type: 'unit.warrior' },
    },
    civs: [{ civType: 'civ.rome', human: true }, { civType: 'civ.england' }],
  });
  for (const [label, civ] of [
    ['A', 0],
    ['B', 1],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ === 0 ? 'player' : 'ai';
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  const origin = state.civs[0]!.capital!;
  const destination = state.civs[1]!.capital!;
  state.cities[origin]!.customName = 'Rome';
  state.cities[destination]!.customName = 'Babylon';
  addPair(state, pairKey(0, 1)).met = 1;
  return { state, ctx, origin, destination, units, tiles };
}

test('WP-121m-AC1 WP-121m-AC3 UI-550 UI-690 TRADE-440: project ordered trade notices without writing state', () => {
  const { state, origin, destination } = fixture();
  const turn = 40;
  const base = { turn, seenBy: [0], route: 0, owner: 0, origin, destination };
  const end = { ...base, type: 'TradeRouteEnded' as const };
  const events: GameEvent[] = [
    { ...end, seq: 1, cause: 'changed', otherCiv: null },
    { ...base, seq: 2, type: 'TradeRouteStarted' },
    { ...base, seq: 3, type: 'TradeRouteChanged' },
    { ...end, seq: 4, cause: 'war', otherCiv: 1 },
    { ...end, seq: 5, cause: 'cityLost', otherCiv: null },
    { ...end, seq: 6, cause: 'traderLost', otherCiv: 1 },
    { ...end, seq: 7, cause: 'eliminated', otherCiv: null },
    { ...end, seq: 8, cause: 'war', otherCiv: 1, owner: 1 },
  ];
  const before = hashState(state);
  const project = () => notificationEvents(events, state, 0, cityName);
  expect(project().map(({ seq, text, level }) => [seq, text, level])).toEqual([
    [1, 'Trade route Rome to Babylon cancelled', 'log'],
    [2, 'Trade route started: Rome to Babylon', 'log'],
    [3, 'Trade route changed to Babylon', 'log'],
    [4, 'Trade route Rome to Babylon ended: war with England', 'popup'],
    [5, 'Trade route Rome to Babylon ended: path lost', 'popup'],
    [6, 'Trade route Rome to Babylon ended: Trader plundered by England', 'popup'],
  ]);
  expect(project()).toEqual(project());
  expect(
    notificationEvents(events.slice(0, 3), state, 0, cityName, { routeStarted: 'popup' }).map(
      ({ level }) => level,
    ),
  ).toEqual(['log', 'log', 'log']);
  expect(hashState(state)).toBe(before);
});

test('WP-121-AC4/AC5 UI-730: seen military movement yields one deterministic alert per turn', () => {
  const { state, ctx, units, tiles } = fixture();
  addPair(state, pairKey(0, 1)).status = 'war';
  const move = {
    type: 'UnitMoved',
    cause: 'order',
    owner: 1,
    unit: units.X!,
    turn: 1,
    path: [tiles.X!],
    embarked: false,
    seenBy: [1],
    seq: 1,
  } as const;
  const hidden: GameEvent = { ...move, path: [...move.path], seenBy: [1] };
  const visible: GameEvent = { ...hidden, seenBy: [0, 1], seq: 2 };
  const before = hashState(state);
  const project = () =>
    classifyNotificationEvents([hidden, visible, { ...visible, seq: 3 }], state, 0, cityName, ctx);
  expect(project()).toMatchObject([
    { kind: 'enemyNearCity', seq: 2, target: { screen: 'tile', tile: tiles.X } },
  ]);
  expect(project()).toEqual(project());
  expect(hashState(state)).toBe(before);
});

test('WP-121-AC4 UI-730: camp alerts are owner-scoped and city attacks are once per war', () => {
  const { state, ctx, origin, tiles, units } = fixture();
  const combatant = {
    kind: 'unit',
    id: units.X!,
    civ: 1,
    tile: tiles.X!,
    unitType: 'unit.warrior',
    strength: 20,
    hpBefore: 100,
    damage: 0,
    hpAfter: 100,
    xp: 0,
    killed: false,
  } as const;
  const attack = {
    type: 'CombatResolved',
    kind: 'melee',
    attacker: combatant,
    defender: { ...combatant, kind: 'city', id: origin, civ: 0, tile: tiles.A!, unitType: null },
    rolls: [],
    wallsDamage: 0,
    turn: 4,
    seenBy: [0, 1],
    seq: 4,
  } satisfies GameEvent;
  const events: GameEvent[] = [
    { type: 'CampCreated', tile: tiles.B!, turn: 4, seenBy: [1], seq: 1 },
    { type: 'CampAlerted', civ: 1, tile: tiles.B!, turn: 4, seenBy: [0, 1], seq: 2 },
    { type: 'CampAlerted', civ: 0, tile: tiles.B!, turn: 4, seenBy: [1], seq: 3 },
    attack,
    { ...attack, turn: 5, seq: 5 },
  ];
  expect(
    classifyNotificationEvents(events, state, 0, cityName, ctx).map(({ seq, kind }) => [seq, kind]),
  ).toEqual([
    [3, 'campSpotted'],
    [4, 'cityAttacked'],
  ]);
});

test('WP-121 UI-730: saved attacks from an earlier war do not consume the current war alert', () => {
  const { state, ctx, origin, tiles, units } = fixture();
  const combatant = {
    kind: 'unit',
    id: units.X!,
    civ: 1,
    tile: tiles.X!,
    unitType: 'unit.warrior',
    strength: 20,
    hpBefore: 100,
    damage: 0,
    hpAfter: 100,
    xp: 0,
    killed: false,
  } as const;
  const attack = {
    type: 'CombatResolved',
    kind: 'melee',
    attacker: combatant,
    defender: { ...combatant, kind: 'city', id: origin, civ: 0, tile: tiles.A!, unitType: null },
    rolls: [],
    wallsDamage: 0,
    turn: 4,
    seenBy: [0, 1],
    seq: 4,
  } satisfies GameEvent;
  state.meta.turn = 20;
  beginWar(state, ctx, 1, 0, 'casus.surprise');
  const saved = classifyNotificationEvents([attack], state, 0, cityName, ctx, { history: true });
  const live = classifyNotificationEvents(
    [{ ...attack, turn: 20, seq: 20 }],
    state,
    0,
    cityName,
    ctx,
  );
  expect(saved).toHaveLength(1);
  expect(live).toHaveLength(1);
  expect(saved[0]!.once).not.toBe(live[0]!.once);
});

test('WP-121 UI-730: reconstruct a closed class on its closing recruit, not its oldest recruit', () => {
  const { state, ctx } = fixture();
  const cls = 'gp.great_scientist';
  const [first, last] = ctx.rules.order.person!.filter(
    (id) => ctx.rules.records[id]?.class === cls,
  );
  state.greatPeople.offers[cls] = [];
  const recruit = {
    type: 'GreatPersonRecruited',
    civ: 1,
    person: first! as `person.${string}`,
    method: 'points',
    unit: null,
    seenBy: [1],
    turn: 3,
    seq: 3,
  } satisfies GameEvent;
  expect(
    classifyNotificationEvents(
      [recruit, { ...recruit, person: last! as `person.${string}`, turn: 40, seq: 40 }],
      state,
      0,
      cityName,
      ctx,
      { history: true },
    ),
  ).toMatchObject([{ kind: 'gpClassClosed', turn: 40, seq: 40 }]);
});

test('WP-121m-AC2 UI-690 UI-700: filter unseen and foreign growth, respect off and retain the war floor', () => {
  const { state, origin, destination } = fixture();
  addPair(state, pairKey(0, 1)).met = null;
  const growth = { type: 'CityGrew' as const, turn: 40, city: origin, population: 4 };
  const events: GameEvent[] = [
    { ...growth, seq: 1, seenBy: [1] },
    { ...growth, seq: 2, seenBy: [0], city: destination },
    { ...growth, seq: 3, seenBy: [0] },
    {
      type: 'WarDeclared',
      seq: 4,
      turn: 40,
      seenBy: [0, 1],
      aggressor: 1,
      target: 0,
      casusBelli: 'casus.surprise',
      joined: [],
      reason: null,
    },
  ];
  expect(notificationEvents(events, state, 0, cityName)).toMatchObject([
    { seq: 3, level: 'toast', text: 'Rome grew to 4', sound: false },
    { seq: 4, level: 'popup', text: 'An unmet civilization declared war on you' },
  ]);
  expect(
    notificationEvents(events, state, 0, cityName, { cityGrew: 'off', warDeclaredOnYou: 'off' }),
  ).toMatchObject([{ seq: 4, level: 'toast' }]);
});

test('WP-121-AC3/AC5 UI-690: owned tile claims remain logged when city growth is off', () => {
  const { state, origin, destination, tiles } = fixture();
  const claim = {
    type: 'TileClaimed',
    city: origin,
    tile: tiles.A!,
    cause: 'growth',
    turn: 40,
    seq: 1,
  } as const;
  const entries = notificationEvents(
    [
      { ...claim, seenBy: [0] },
      { ...claim, seenBy: [1], seq: 2 },
      { ...claim, city: destination, seenBy: [0], seq: 3 },
      { type: 'CityGrew', city: origin, population: 2, turn: 40, seq: 4, seenBy: [0] },
    ],
    state,
    0,
    cityName,
    { cityGrew: 'off' },
  );
  expect(entries).toMatchObject([
    { seq: 1, kind: 'tileClaimed', level: 'log', target: { screen: 'tile', tile: tiles.A } },
  ]);
});

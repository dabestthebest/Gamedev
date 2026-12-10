import { expect, test } from 'vitest';
import { notificationEvents } from '#client/ui/notificationEvents.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import type { GameEvent, GameState } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

const cityName = (city: GameState['cities'][number]) => city.customName!;

function fixture() {
  const { state, ctx, units } = makeState(['gAg.g.g.gBg.'], {
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 1, type: 'unit.settler' } },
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
  return { state, origin, destination };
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

import { expect, expectTypeOf, test } from 'vitest';
import { canonicalJson } from '#core/hash.ts';
import { SLICE_KEYS as districts } from '#rules/districts/slice.ts';
import { SLICE_KEYS as wonders } from '#rules/wonders/slice.ts';
import { SLICE_KEYS as tech } from '#rules/tech/slice.ts';
import { SLICE_KEYS as eras } from '#rules/eras/slice.ts';
import { SLICE_KEYS as culture } from '#rules/culture/slice.ts';
import { SLICE_KEYS as religion } from '#rules/religion/slice.ts';
import { SLICE_KEYS as greatPeople } from '#rules/greatpeople/slice.ts';
import { SLICE_KEYS as trade } from '#rules/trade/slice.ts';
import { SLICE_KEYS as loyalty } from '#rules/loyalty/slice.ts';
import { SLICE_KEYS as cityStates } from '#rules/citystates/slice.ts';
import { SLICE_KEYS as diplomacy } from '#rules/diplomacy/slice.ts';
import { SLICE_KEYS as world } from '#rules/world/slice.ts';
import { SLICE_KEYS as victory } from '#rules/victory/slice.ts';
import { SLICE_KEYS as ai } from '#rules/memory/slice.ts';
import type { DealItem, ProposalTerms } from '#rules/diplomacy/slice.ts';
import type { VictorySlice } from '#rules/victory/slice.ts';

test('WP-004b-AC1 WP-004b-AC2 WP-004b-AC3 WP-004b-AC6 ARCH-270: every documented state key is exported exactly once', () => {
  const parts = [
    districts,
    wonders,
    tech,
    eras,
    culture,
    religion,
    greatPeople,
    trade,
    loyalty,
    cityStates,
    diplomacy,
    world,
    victory,
    ai,
  ];
  const keys = parts.flat();
  expect(keys).toEqual([
    'districts',
    'wonders',
    'tech',
    'eras',
    'culture',
    'religion',
    'greatPeople',
    'trade',
    'loyalty',
    'cityStates',
    'diplomacy',
    'world',
    'victory',
    'history',
    'ai',
  ]);
  expect(new Set(keys).size).toBe(keys.length);
  expect(canonicalJson(parts.flat())).toBe(canonicalJson(keys));
});

test('WP-004b-AC4 WP-004b-AC5 ARCH-270: absent values are null and deals only accept the documented discriminants', () => {
  const fixture = {
    kind: 'peace',
    give: [{ kind: 'city', city: 2 }],
    take: [],
  } satisfies ProposalTerms;
  const vacant = {
    winner: null,
    type: null,
    turn: null,
    continued: false,
    resume: null,
    retiredTurn: null,
    spaceComponents: {},
    warnings: [],
  } satisfies VictorySlice;
  expect(JSON.parse(canonicalJson(fixture))).toEqual(fixture);
  expect(JSON.parse(canonicalJson(vacant))).toEqual(vacant);
  expectTypeOf<{ kind: 'score' }>().not.toExtend<ProposalTerms>();
  expectTypeOf<{ kind: 'gold' }>().not.toExtend<DealItem>();
  expectTypeOf<undefined>().not.toExtend<VictorySlice['winner']>();
});

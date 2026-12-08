import { expect, expectTypeOf, test } from 'vitest';
import { canonicalJson } from '#core/hash.ts';
import type { MovementCommand } from '#rules/movement/commands.ts';
import type { MovementEvent, MovementEventPayloads } from '#rules/movement/events.ts';
import type { VisibilityEvent } from '#rules/visibility/events.ts';
import type { TurnCommand } from '#rules/turn/commands.ts';

test('WP-040-AC1 WP-040-AC2 WP-040-AC3 WP-040-AC6 ARCH-340 ARCH-380: flat command and event envelopes serialize identically', () => {
  const command = { type: 'MoveUnit', civ: 0, unit: 7, path: [8] } satisfies MovementCommand;
  const event = {
    type: 'UnitMoved',
    seq: 1,
    turn: 4,
    seenBy: [0],
    unit: 7,
    owner: 0,
    path: [8],
    embarked: false,
    cause: 'order',
  } satisfies MovementEvent;
  expect(canonicalJson(command)).toBe('{"civ":0,"path":[8],"type":"MoveUnit","unit":7}');
  expect(canonicalJson(event)).toBe(canonicalJson({ ...event, seenBy: [0] }));
  expectTypeOf<MovementEventPayloads['UnitMoved']['cause']>().toEqualTypeOf<
    'order' | 'goto' | 'automation' | 'route' | 'expelled' | 'advance'
  >();
});

test('WP-040-AC4 WP-040-AC5 ARCH-340 ARCH-380: required fields and visibility nullability are fixed', () => {
  expectTypeOf<{
    type: 'MoveUnit';
    civ: 0;
    unit: 7;
    path: string[];
  }>().not.toExtend<MovementCommand>();
  expectTypeOf<{ type: 'EndTurn'; civ: 0 }>().not.toExtend<TurnCommand>();
  expectTypeOf<Extract<VisibilityEvent, { type: 'TilesRevealed' }>['unit']>().toEqualTypeOf<
    number | null
  >();
  expectTypeOf<{
    type: 'VisibilityChanged';
    seq: 1;
    turn: 1;
    civ: 0;
  }>().not.toExtend<VisibilityEvent>();
});

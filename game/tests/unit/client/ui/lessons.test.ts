import { expect, test } from 'vitest';
import { lessonEvents } from '#client/state/lessonTriggers.ts';
import { nextLesson } from '#client/ui/lessons.tsx';
import type { GameEvent } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-160-AC2 UI-890: only one lesson per turn; modals block except for capture', () => {
  const { state, ctx } = makeState(['g.g.g.']);
  const base = { turn: 1, seenBy: [0] };
  const queue = lessonEvents(
    [
      { ...base, seq: 1, type: 'CivsMet', a: 0, b: 1 },
      { ...base, seq: 2, type: 'CityStateMet', civ: 0, cityState: 2, first: true },
      { ...base, seq: 3, type: 'CaptureChoiceRequired', city: 1, civ: 0, options: ['keep'] },
    ],
    state,
    0,
    ctx.rules,
  );
  expect(queue).toEqual(['diplomacy', 'cityStates', 'capture']);
  expect(nextLesson(queue, 'other', false)).toBeUndefined();
  expect(nextLesson(queue, null, false)).toBe('diplomacy');
  expect(nextLesson(queue.slice(1), null, true)).toBeUndefined();
  expect(nextLesson(queue.slice(1), null, false)).toBe('cityStates');
  expect(nextLesson(queue, 'capture', false)).toBe('capture');
});

test('UI-890: reducing a city to zero HP teaches that capture needs melee', () => {
  const { state, ctx } = makeState(['g.g.g.']);
  const attacker = {
    kind: 'unit',
    id: 1,
    civ: 0,
    tile: 0,
    unitType: 'unit.warrior',
    strength: 20,
    hpBefore: 100,
    damage: 0,
    hpAfter: 100,
    xp: 0,
    killed: false,
  } as const;
  const strike: GameEvent = {
    type: 'CombatResolved',
    kind: 'ranged',
    attacker,
    defender: {
      ...attacker,
      kind: 'city',
      civ: 1,
      tile: 1,
      unitType: null,
      hpBefore: 10,
      damage: 10,
      hpAfter: 0,
    },
    rolls: [],
    wallsDamage: 0,
    turn: 1,
    seq: 1,
    seenBy: [0, 1],
  };
  expect(lessonEvents([strike], state, 0, ctx.rules)).toEqual(['captureMelee']);
  expect(lessonEvents([{ ...strike, kind: 'bombard' }], state, 0, ctx.rules)).toEqual([
    'captureMelee',
  ]);
  expect(lessonEvents([{ ...strike, kind: 'melee' }], state, 0, ctx.rules)).toEqual([
    'captureMelee',
  ]);
});

import { expect, test } from 'vitest';
import { applyCommand, hashState, predict } from '#rules/api.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test.each([
  ['unit.man_at_arms', 'promo.elite_guard'],
  ['unit.tank', 'promo.breakthrough'],
] as const)(
  'WP-018-AC2 UNIT-390: %s with %s can attack twice but not three times',
  (type, promotion) => {
    const { state, ctx, units, tiles } = makeState(['gBgAg.', ' gDgCg.'], {
      units: {
        A: { owner: 0, type, moves: 16, promotions: [promotion] },
        B: { owner: 3, type: 'unit.warrior', hp: 1 },
        C: { owner: 3, type: 'unit.warrior', hp: 1 },
        D: { owner: 3, type: 'unit.warrior', hp: 1 },
      },
    });
    const attack = (target: number) =>
      applyCommand(state, { type: 'MeleeAttack', civ: 0, unit: units.A!, target }, ctx);
    expect(attack(tiles.B!)).toMatchObject({ ok: true });
    expect(attack(tiles.D!)).toMatchObject({ ok: true });
    expect(state.units[units.A!]!.moves).toBeGreaterThan(0);
    expect(state.units[units.A!]!.attacksThisTurn).toBe(2);
    expect(attack(tiles.C!)).toMatchObject({ ok: false, reason: 'ERR_COMBAT_NO_ATTACKS' });
  },
);

test.each([
  ['unit.horseman', 16, 12],
  ['unit.courser', 3, 0],
  ['unit.cavalry', 20, 16],
  ['unit.warrior', 8, 0],
] as const)(
  'WP-018-AC1 UNIT-420: %s spends its canonical attack movement cost',
  (type, moves, left) => {
    const { state, ctx, units, tiles } = makeState(['gAgBg.'], {
      units: {
        A: { owner: 0, type, moves },
        B: { owner: 3, type: 'unit.warrior' },
      },
    });
    expect(
      applyCommand(state, { type: 'MeleeAttack', civ: 0, unit: units.A!, target: tiles.B! }, ctx),
    ).toMatchObject({ ok: true });
    expect(state.units[units.A!]!.moves).toBe(left);
  },
);

test.each([
  [9, 6],
  [10, 1],
  [29, 1],
])('WP-018-AC6 UNIT-820: camp melee at %i XP awards %i XP after bonuses', (xp, gained) => {
  const { state, ctx, units, tiles } = makeState(['gAgB'], {
    units: {
      A: { owner: 0, type: 'unit.warrior', xp },
      B: { owner: 3, type: 'unit.warrior' },
    },
  });
  state.world.camps[tiles.B!] = {
    tile: tiles.B!,
    created: 1,
    nextSpawnTurn: 5,
    spawns: 0,
    guard: units.B!,
  };
  const attacker = state.units[units.A!]!;
  attacker.xpBonusPct = 50;
  const cmd = { type: 'MeleeAttack', civ: 0, unit: attacker.id, target: tiles.B! } as const;
  expect(predict(state, ctx, cmd)?.expected.attacker.xp).toBe(gained);
  const result = applyCommand(state, cmd, ctx);
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'CombatResolved',
        attacker: expect.objectContaining({ xp: gained }),
      }),
    ]),
  });
  expect(attacker.xp).toBe(xp + gained);
});

test('WP-018-AC1 WP-018-AC6 UNIT-550 UNIT-560 UNIT-570 UNIT-580 scenario 5: preview and resolve a melee tie deterministically', () => {
  function run() {
    const { state, ctx, units, tiles } = makeState(['gAgB'], {
      units: {
        A: { owner: 0, type: 'unit.warrior', hp: 10 },
        B: { owner: 3, type: 'unit.warrior', hp: 12 },
      },
    });
    const command = { type: 'MeleeAttack', civ: 0, unit: units.A!, target: tiles.B! } as const;
    const before = hashState(state);
    expect(predict(state, ctx, command)).toMatchObject({
      strength: { attacker: { total: 11 }, defender: { total: 11 } },
      expected: { attacker: { hpAfter: 1, damage: 9 }, defender: { hpAfter: 0, damage: 12 } },
      kill: 'certain',
    });
    expect(hashState(state)).toBe(before);
    const result = applyCommand(state, command, ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    expect(result.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'CombatResolved',
          kind: 'melee',
          rolls: [expect.any(Number), expect.any(Number)],
        }),
        expect.objectContaining({ type: 'UnitRemoved', unit: units.B, by: 0 }),
        expect.objectContaining({
          type: 'UnitMoved',
          unit: units.A,
          path: [tiles.B],
          cause: 'advance',
        }),
      ]),
    );
    expect(state.units[units.A!]).toMatchObject({ tile: tiles.B, hp: 1, moves: 0, xp: 5 });
    expect(state.units[units.B!]).toBeUndefined();
    expect(state.stats[0]).toEqual({
      'combat.kills_total': 1,
      'combat.kills_barbarian': 1,
      'combat.kills_by_melee': 1,
    });
    expectInvariants(state, ctx);
    return hashState(state);
  }
  expect(run()).toBe(run());
});

test('WP-018-AC3 UNIT-460: attacking a peaceful major consumes neither a move nor a roll', () => {
  const { state, ctx, units, tiles } = makeState(['gAgB'], {
    units: { A: { owner: 0, type: 'unit.warrior' }, B: { owner: 1, type: 'unit.warrior' } },
  });
  const before = hashState(state);
  expect(
    applyCommand(state, { type: 'MeleeAttack', civ: 0, unit: units.A!, target: tiles.B! }, ctx),
  ).toMatchObject({ ok: false, reason: 'ERR_COMBAT_NOT_AT_WAR' });
  expect(hashState(state)).toBe(before);
});

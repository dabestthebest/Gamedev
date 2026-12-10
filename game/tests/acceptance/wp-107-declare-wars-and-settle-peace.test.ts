import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { settleContact } from '#rules/diplomacy/contact.ts';
import { updateAttitude } from '#rules/diplomacy/attitude.ts';
import { attitude, pairOf, viewOf } from '#rules/diplomacy/selectors.ts';
import { closeEliminatedRelations, endWar } from '#rules/diplomacy/warLifecycle.ts';
import { warScore, warTier } from '#rules/diplomacy/warScore.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture(turn = 53) {
  const { state, ctx, tiles, units } = makeState(['gAgBgCg.g.g.g.g.'], {
    turn,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
    units: {
      B: { owner: 0, type: 'unit.warrior' },
    },
  });
  transact(state, ctx, SYSTEMS, (active) => settleContact(state, active), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  for (const [a, b] of [
    [0, 1],
    [0, 2],
    [1, 2],
  ] as const)
    pairOf(state, a, b)!.met = 1;
  return { state, ctx, tiles, units };
}

test('WP-107-AC1 UNIT-200: peace expels a warrior to the lowest-index equidistant legal tile', () => {
  const { state, ctx, tiles, units } = fixture();
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
  state.map.tiles[tiles.B!]!.owner = 1;
  const unit = state.units[units.B!]!;
  const moves = unit.moves;
  const events = transact(state, ctx, SYSTEMS, (active) => endWar(state, active, 0, 1), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  expect(
    events
      .filter(({ type }) => type === 'PeaceMade' || type === 'UnitMoved')
      .map(({ type }) => type),
  ).toEqual(['PeaceMade', 'UnitMoved']);
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'UnitMoved',
      unit: unit.id,
      path: [tiles.A],
      cause: 'expelled',
    }),
  );
  expect(unit).toMatchObject({ tile: tiles.A, moves });
});

test('WP-107-AC2 DIP-280 DIP-290 DIP-300: declaration observes denunciation and peace lock', () => {
  for (const [turn, casusBelli, grievances] of [
    [52, 'casus.surprise', 800],
    [53, 'casus.formal', 400],
  ] as const) {
    const { state, ctx } = fixture(turn);
    const pair = pairOf(state, 0, 1)!;
    pair.peaceTreatyUntil = turn + 1;
    viewOf(state, 0, 1)!.denounced = 50;
    const command = { type: 'DeclareWar', civ: 0, target: 1 } as const;
    expect(applyCommand(state, command, ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_DIP_PEACE_TREATY',
    });
    pair.peaceTreatyUntil = turn;
    expect(applyCommand(state, command, ctx)).toMatchObject({
      ok: true,
      events: expect.arrayContaining([
        expect.objectContaining({
          type: 'WarDeclared',
          aggressor: 0,
          target: 1,
          casusBelli,
          joined: [],
        }),
      ]),
    });
    expect(pair.war).toMatchObject({ since: turn, aggressor: 0, casusBelli });
    expect(viewOf(state, 1, 0)?.grievances).toBe(grievances);
  }
});

test('WP-107-AC3 DIP-320: pact joins defensively unless constrained by a treaty with the aggressor', () => {
  for (const constrained of [false, true]) {
    const { state, ctx } = fixture();
    const treaty = { since: 30, until: null, noticeBy: null };
    pairOf(state, 1, 2)!.defensivePact = treaty;
    if (constrained) pairOf(state, 0, 2)!.friendship = treaty;
    const result = applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx);
    expect(result).toMatchObject({
      ok: true,
      events: expect.arrayContaining([
        expect.objectContaining({ type: 'WarDeclared', joined: constrained ? [] : [2] }),
      ]),
    });
    expect(pairOf(state, 0, 2)?.war?.casusBelli ?? null).toBe(
      constrained ? null : 'casus.justified',
    );
    expect(viewOf(state, 0, 2)?.grievances).toBe(0);
    if (result.ok)
      expect(result.events.filter(({ type }) => type === 'WarDeclared')).toHaveLength(1);
  }
});

test('WP-107-AC4 DIP-370 DIP-380 DIP-390: Medieval war score rounds symmetrically', () => {
  const { state, ctx } = fixture();
  state.eras.world = 'era.medieval';
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) => {
      for (const [unit, owner, by, unitType] of [
        [20, 1, 0, 'unit.man_at_arms'],
        [21, 1, 0, 'unit.man_at_arms'],
        [22, 0, 1, 'unit.crossbowman'],
      ] as const)
        active.emit(
          { type: 'UnitRemoved', unit, owner, by, unitType, tile: 0, cause: 'killed' },
          { civs: [owner, by], tiles: [], global: false },
        );
    },
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  const war = pairOf(state, 0, 1)!.war!;
  expect(war.points).toEqual({ 0: 26, 1: 14 });
  war.points[0]! += 22;
  war.cities[0] = 1;
  expect(warScore(state, ctx.rules, 0, 1)).toBe(55);
  expect(warScore(state, ctx.rules, 1, 0)).toBe(-55);
  expect(warTier(55, 1)).toBe('reparations');
});

test('WP-107-AC5 DIP-870: elimination ends deals and treaties and closes wars without peace', () => {
  const { state, ctx } = fixture();
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
  pairOf(state, 1, 2)!.friendship = { since: 50, until: null, noticeBy: null };
  state.diplomacy.deals[100] = {
    id: 100,
    a: 1,
    b: 2,
    start: 50,
    end: 70,
    missingTurns: { 1: 0, 2: 0 },
    items: [{ from: 1, item: { kind: 'openBorders' } }],
    origin: 'trade',
  };
  state.civs[1]!.alive = false;
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    (active) => closeEliminatedRelations(state, active, 1),
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  expect(
    events.filter(({ type }) => ['DealEnded', 'TreatyEnded', 'PeaceMade'].includes(type)),
  ).toEqual([
    expect.objectContaining({ type: 'DealEnded', cause: 'eliminated' }),
    expect.objectContaining({ type: 'TreatyEnded', cause: 'eliminated', kind: 'friendship' }),
  ]);
  expect(state.diplomacy.deals[100]).toBeUndefined();
  expect(pairOf(state, 1, 2)?.friendship).toBeNull();
  expect(pairOf(state, 0, 1)?.war).toBeNull();
});

test('WP-107-AC6 DIP-910: three military units cause the border modifier after three steps', () => {
  const { state, ctx, tiles } = makeState(['gAgBgCgDg.'], {
    turn: 53,
    units: {
      A: { owner: 0, type: 'unit.swordsman' },
      B: { owner: 0, type: 'unit.swordsman' },
      D: { owner: 0, type: 'unit.swordsman' },
    },
  });
  transact(state, ctx, SYSTEMS, (active) => settleContact(state, active), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  pairOf(state, 0, 1)!.met = 1;
  state.map.tiles[tiles.C!]!.owner = 1;
  for (let turn = 53; turn <= 55; turn++) {
    state.meta.turn = turn;
    transact(state, ctx, SYSTEMS, (active) => updateAttitude(state, active), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
    expect(
      attitude(state, ctx.rules, 1, 0)?.lines.find(
        (line) => line.key === 'attitude.troops_on_border',
      )?.value,
    ).toBe(turn === 55 ? -20 : undefined);
  }
});

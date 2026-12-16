import { expect, test } from 'vitest';
import { initialMemory } from '#ai/posture.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, wouldAccept } from '#rules/api.ts';
import { settleContact } from '#rules/diplomacy/contact.ts';
import { pairOf } from '#rules/diplomacy/selectors.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record as GameRecord } from '#tools/sim/collectors.ts';
import dip from '#tools/sim/metrics/dip.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const met = () => {
  const fixture = makeState(['gAgB'], {
    turn: 53,
    civs: [{ civType: 'civ.rome', human: true }, { civType: 'civ.korea' }],
  });
  transact(fixture.state, fixture.ctx, SYSTEMS, (active) => settleContact(fixture.state, active), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  pairOf(fixture.state, 0, 1)!.met = 1;
  return fixture;
};

test('WP-179-AC1 TEST-490 DIP-450 scenario 12: only an executed forced acceptance of empty terms is recorded', () => {
  const { state, ctx } = met();
  const accepted: number[][] = [];
  ctx.observeForcedWhitePeace = (a, b) => accepted.push([a, b]);
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
  pairOf(state, 0, 1)!.war!.points[1] = 10;
  state.civs[0]!.gold = 1000;
  const terms = { kind: 'peace' as const, give: [], take: [] };
  state.meta.turn = 58;
  const command = { type: 'Propose' as const, civ: 0, to: 1, terms };
  expect(wouldAccept(state, ctx, 0, 1, terms).accept).toBe(false);
  expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(accepted).toEqual([]);
  state.meta.turn = 61;
  expect(wouldAccept(state, ctx, 0, 1, terms).accept).toBe(true);
  expect(accepted).toEqual([]);
  expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(accepted).toEqual([[0, 1]]);
});

test('WP-179-AC2 TEST-490 DIP-970: distinguish planned-war permission from blocked and player denunciations', () => {
  const { state, ctx } = met();
  const origins: string[] = [];
  ctx.observeDenouncement = (_civ, origin) => origins.push(origin);
  state.meta.activeCiv = 1;
  state.ai[1] = initialMemory(53);
  const command = { type: 'Denounce', civ: 1, target: 0 } as const;
  expect(applyCommand(state, command, ctx)).toMatchObject({ ok: false, reason: 'ERR_DIP_AI_GATE' });
  state.ai[1]!.plannedWar = { target: 0, declareTurn: 70, reason: 'AI_REASON_HOSTILITY' };
  expect(applyCommand(state, command, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  expect(applyCommand(state, { type: 'Denounce', civ: 0, target: 1 }, ctx).ok).toBe(true);
  expect(origins).toEqual(['plannedWar']);
});

test('WP-179-AC3 TEST-490 DIP-450 DIP-970: use a strict 40% peace band and report origin counts', () => {
  const game = {
    majors: [{ civ: 0 }, { civ: 1 }],
    wars: Array.from({ length: 5 }, () => ({ kind: 'Major' })).concat([{ kind: 'City-state' }]),
    diplomacyDecisions: {
      forcedWhitePeace: [
        { a: 0, b: 1 },
        { a: 0, b: 1 },
        { a: 0, b: 4 },
      ],
      denouncements: [
        { civ: 0, origin: 'hostile' },
        { civ: 0, origin: 'plannedWar' },
      ],
    },
  } as unknown as GameRecord;
  expect(dip.collect(game, [], [], loadRuleset())).toEqual(
    expect.arrayContaining([
      {
        metric: 'Major wars ending in forced white peace (%)',
        value: 40,
        band: '< 40',
        warning: true,
      },
      { metric: 'Seat 0: hostile denunciations', value: 1, band: 'informational', warning: false },
      {
        metric: 'Seat 0: attitudeDrop denunciations',
        value: 0,
        band: 'informational',
        warning: false,
      },
    ]),
  );
});

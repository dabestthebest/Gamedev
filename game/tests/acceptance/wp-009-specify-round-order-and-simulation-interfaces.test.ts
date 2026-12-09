import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { applyCommand, hashState } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { CURRENT_SCHEMA_VERSION } from '#rules/state/version.ts';
import { processRound, runRoundSteps } from '#rules/turn/order.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-009-AC1 WP-009-AC2 WP-009-AC4 WP-009-AC5 WP-009-AC6 ARCH-500 ARCH-570 ARCH-690: registry follows Table 3.11 and spectator fixtures begin in AI phase', () => {
  const expected =
    'begin yields deals gold growth production research culture borders faith religionSpread greatPeople loyalty trade cityStates barbarians units cityDefense warWeariness diplomacy eras victory history log advance'.split(
      ' ',
    );
  expect(Object.keys(ROUND_STEPS)).toEqual(expected);
  const sequence: string[] = [];
  runRoundSteps(
    (step) => sequence.push(step),
    () => sequence.push('settle'),
  );
  expect(sequence).toEqual(expected.flatMap((step) => [step, 'settle']));
  expect(CURRENT_SCHEMA_VERSION).toBe(1);
  const fixture = () =>
    makeState(['g.'], { civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea' }] }).state.meta;
  expect(fixture()).toMatchObject({
    phase: 'ai',
    turn: 1,
    activeCiv: 0,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  });
  expect(fixture()).toEqual(fixture());
});

test('WP-009-AC5 ARCH-570: do not run later round steps after settlement fails', () => {
  const sequence: string[] = [];
  expect(() =>
    runRoundSteps(
      (step) => sequence.push(step),
      () => {
        throw new Error('settlement failed');
      },
    ),
  ).toThrow('settlement failed');
  expect(sequence).toEqual(['begin']);
});

test('WP-009-AC2 ARCH-570: round steps deliver reactions and settle before the next step', () => {
  const { state, ctx, tiles } = makeState(['gA']);
  const scratch: { history: number[] } = { history: [] };
  const events = processRound(
    state,
    ctx,
    SYSTEMS,
    {
      begin(state, active) {
        state.map.tiles[tiles.A!]!.owner = 0;
        active.emit({ type: 'RoundStarted' }, { tiles: [], civs: [], global: true });
      },
      yields(state, active) {
        expect(active.cache.visible.get(0)?.has(tiles.A!)).toBe(true);
        state.meta.phase = 'ended';
      },
      deals() {
        throw new Error('round continued after game ended');
      },
      history(state, _active, scratch) {
        scratch.history.push(state.meta.turn);
      },
    },
    scratch,
  );
  expect(scratch.history).toEqual([1]);
  expect(events.map(({ type }) => type)).toEqual([
    'RoundStarted',
    'TilesRevealed',
    'VisibilityChanged',
  ]);
  expect(processRound(state, ctx, SYSTEMS, {}, scratch)).toEqual([]);
});

test('WP-009-AC3 TEST-950 TEST-960 TEST-970: checkpoint template captures evidence, severities and verdict', () => {
  const report = readFileSync(
    new URL('../../../plan/repo/docs/playtest/README.md', import.meta.url),
    'utf8',
  );
  expect(report).toContain('Date, build ID and tester');
  expect(report).toContain('Setup, seed and wall time');
  expect(report).toContain('one pass/fail and a note per item');
  expect(report).toContain('attached saves and `__game.exportCommandLog()` output');
  expect(report).toContain('follow-up issue or work package for each S1/S2');
  expect(report).toContain('S1 is a crash, softlock, lost save, wrong victory or elimination');
  expect(report).toContain('S2 is a rule deviation, misleading or missing number or tooltip');
  expect(report).toContain('S3 is a minor issue with a workaround; S4 is cosmetic');
  expect(report).toContain(
    "all required items pass, S1 count is zero and S2 count meets the checkpoint's limit",
  );
  expect(report).toContain('Repeat a failed checkpoint after fixes merge');
});

test('WP-009-AC2 WP-009-AC4 ARCH-500 ARCH-570: repeated spectator rounds advance without a player phase', () => {
  function play() {
    const { state, ctx } = makeState(['g.'], {
      civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea' }],
    });
    const events = [];
    for (let turn = 1; turn <= 2; turn++) {
      for (const civ of [0, 1, 2, 3]) {
        expect(state.meta).toMatchObject({ phase: 'ai', turn, activeCiv: civ });
        const result = applyCommand(state, { type: 'EndTurn', civ, force: false }, ctx);
        if (!result.ok) throw new Error(result.reason);
        events.push(result.events.map(({ type }) => type));
      }
    }
    expect(state.meta).toMatchObject({ phase: 'ai', turn: 3, activeCiv: 0 });
    expect(events).toEqual([
      ['CivTurnEnded', 'CivTurnStarted'],
      ['CivTurnEnded', 'CivTurnStarted'],
      ['CivTurnEnded', 'CivTurnStarted'],
      ['CivTurnEnded', 'RoundStarted', 'TurnStarted', 'CivTurnStarted'],
      ['CivTurnEnded', 'CivTurnStarted'],
      ['CivTurnEnded', 'CivTurnStarted'],
      ['CivTurnEnded', 'CivTurnStarted'],
      ['CivTurnEnded', 'RoundStarted', 'TurnStarted', 'CivTurnStarted'],
    ]);
    expectInvariants(state, ctx);
    return { hash: hashState(state), events };
  }
  expect(play()).toEqual(play());
});

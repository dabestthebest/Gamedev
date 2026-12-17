import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-154-AC2 VIC-350 VIC-360 VIC-370: a barbarian killing the last Settler eliminates its owner in unit ID order', () => {
  const { state, ctx, units, tiles } = makeState(['gAg.g.g.gBg.g.gWgTg.gSgZ'], {
    turn: 140,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      W: { owner: 2, type: 'unit.warrior' },
      T: { owner: 2, type: 'unit.scout' },
      S: { owner: 2, type: 'unit.settler' },
      Z: { owner: 4, type: 'unit.warrior' },
    },
  });
  state.map.starts = [tiles.A!, tiles.B!, tiles.S!];
  for (const [civ, label] of [
    [0, 'A'],
    [1, 'B'],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ === 0 ? 'player' : 'ai';
    const result = applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx);
    if (!result.ok) throw new Error(result.reason);
  }
  state.meta.activeCiv = 4;
  state.victory.warnings = ['2:domination:capitals'];
  const result = applyCommand(
    state,
    { type: 'MoveUnit', civ: 4, unit: units.Z!, path: [tiles.S!] },
    ctx,
  );
  if (!result.ok) throw new Error(result.reason);
  expect(
    result.events.filter(({ type }) => type === 'UnitRemoved' || type === 'CivEliminated'),
  ).toMatchObject([
    { type: 'UnitRemoved', unit: units.S, cause: 'killed', by: 4 },
    { type: 'UnitRemoved', unit: units.W, cause: 'eliminated' },
    { type: 'UnitRemoved', unit: units.T, cause: 'eliminated' },
    { type: 'CivEliminated', civ: 2, by: 4 },
  ]);
  expect(state.civs[2]).toMatchObject({ alive: false, eliminatedTurn: 140, originalCapital: null });
  expect(state.victory).toMatchObject({ warnings: [], winner: null });
  expectInvariants(state, ctx);
});

test('WP-154-AC2 WP-154-AC3 VIC-350 VIC-360 VIC-370 VIC-400 VIC-700: losing the last Settler ends the human game', () => {
  const { state, ctx, units, tiles } = makeState(['gSgWgR'], {
    turn: 12,
    flags: { noVictory: true },
    units: {
      S: { owner: 0, type: 'unit.settler' },
      W: { owner: 0, type: 'unit.warrior' },
      R: { owner: 1, type: 'unit.settler' },
    },
  });
  state.map.starts = [tiles.S!, tiles.R!];
  state.victory.warnings = ['0:domination:capitals', '1:domination:capitals'];
  const result = applyCommand(state, { type: 'DisbandUnit', civ: 0, unit: units.S! }, ctx);
  expect(result.ok && result.events).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ type: 'UnitRemoved', unit: units.W, cause: 'eliminated' }),
      expect.objectContaining({ type: 'CivEliminated', civ: 0 }),
      expect.objectContaining({ type: 'GameEnded', winner: null, humanResult: 'eliminated' }),
    ]),
  );
  expect(state.meta.phase).toBe('ended');
  expect(state.civs[0]).toMatchObject({ alive: false, eliminatedTurn: 12 });
  expect(state.victory.resume).toBeNull();
  expect(state.victory.warnings).toEqual(['1:domination:capitals']);
  expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_ENGINE_GAME_ENDED',
  });
});

test('WP-154-AC1 WP-154-AC4 WP-154-AC5 VIC-430 VIC-440 VIC-600 VIC-610 VIC-700: taking the last required capital wins immediately', () => {
  function play(reverse: boolean) {
    const { state, ctx, units, tiles } = makeState(['gAg.g.gXgBg.g.g.gYgCg.g.g.gD'], {
      turn: 140,
      civs: [
        { civType: 'civ.rome', human: true },
        { civType: 'civ.korea' },
        { civType: 'civ.greece' },
      ],
      units: {
        A: { owner: 0, type: 'unit.settler' },
        B: { owner: 1, type: 'unit.settler' },
        C: { owner: 2, type: 'unit.settler' },
        D: { owner: 2, type: 'unit.settler' },
        X: { owner: 0, type: 'unit.swordsman' },
        Y: { owner: 0, type: 'unit.swordsman' },
      },
    });
    state.map.starts = [tiles.A!, tiles.B!, tiles.C!];
    for (const [label, civ] of [
      ['A', 0],
      ['B', 1],
      ['C', 2],
      ['D', 2],
    ] as const) {
      state.meta.activeCiv = civ;
      state.meta.phase = civ === 0 ? 'player' : 'ai';
      expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(
        true,
      );
    }
    state.meta.activeCiv = 0;
    state.meta.phase = 'player';
    addPair(state, pairKey(0, 1)).status = 'war';
    addPair(state, pairKey(0, 2)).status = 'war';
    state.units[units.X!]!.tile = tiles.X!;
    state.units[units.Y!]!.tile = tiles.Y!;
    const capture = (label: 'B' | 'C') => {
      const city = state.cities[state.map.tiles[tiles[label]!]!.city!]!;
      city.hp = 0;
      const result = applyCommand(
        state,
        { type: 'MeleeAttack', civ: 0, unit: units[label === 'B' ? 'X' : 'Y']!, target: city.tile },
        ctx,
      );
      if (!result.ok) throw new Error(result.reason);
      return result.events;
    };
    const first = capture(reverse ? 'C' : 'B');
    expect(first.some(({ type }) => type === 'CityTransferred')).toBe(true);
    expect(first.some(({ type }) => type === 'GameEnded')).toBe(false);
    expect(state.victory.winner).toBeNull();
    state.victory.warnings = ['0:domination:capitals'];
    const last = reverse ? 'B' : 'C';
    const events = capture(last);
    expect(
      events.filter(({ type }) =>
        ['CityTransferred', 'VictoryAchieved', 'GameEnded'].includes(type),
      ),
    ).toMatchObject([
      { type: 'CityTransferred', from: last === 'B' ? 1 : 2, to: 0 },
      { type: 'VictoryAchieved', civ: 0, victoryType: 'domination', turn: 140, seenBy: [0, 1, 2] },
      {
        type: 'GameEnded',
        winner: 0,
        victoryType: 'domination',
        humanResult: 'victory',
        seenBy: [0, 1, 2],
      },
    ]);
    expect(state.meta).toMatchObject({ phase: 'ended', turn: 140, activeCiv: 0 });
    expect(state.victory).toMatchObject({
      winner: 0,
      type: 'domination',
      turn: 140,
      warnings: [],
      resume: { phase: 'player', activeCiv: 0, nextStep: null },
    });
    expect(state.civs[1]).toMatchObject({
      alive: false,
      originalCapital: state.map.tiles[tiles.B!]!.city,
    });
    expect(state.civs[2]?.alive).toBe(true);
    expectInvariants(state, ctx);
    return { first, events };
  }
  expect(play(false)).toEqual(play(false));
  expect(play(true)).toEqual(play(true));
});

test('WP-154-AC1 WP-154-AC4 WP-154-AC5 WP-154-AC6 VIC-440 VIC-455 VIC-600 VIC-610: before founding, a sole survivor has not won', () => {
  function run() {
    const { state, ctx, units, tiles } = makeState(['gSgR'], {
      activeCiv: 1,
      units: { S: { owner: 0, type: 'unit.settler' }, R: { owner: 1, type: 'unit.settler' } },
    });
    state.map.starts = [tiles.S!, tiles.R!];
    const result = applyCommand(state, { type: 'DisbandUnit', civ: 1, unit: units.R! }, ctx);
    expect(result.ok && result.events.some(({ type }) => type === 'VictoryAchieved')).toBe(false);
    expect(state.victory.winner).toBeNull();
    expect(state.civs[1]?.alive).toBe(false);
    return result;
  }
  expect(run()).toEqual(run());
});

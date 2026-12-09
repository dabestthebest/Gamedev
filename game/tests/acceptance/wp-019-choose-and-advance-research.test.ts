import { expect, test } from 'vitest';
import {
  applyCommand,
  checkInvariants,
  createContext,
  createGame,
  hashState,
  researchPath,
} from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-019-AC1 AC2 AC3 AC4 AC5 TECH-110 TECH-120 TECH-130 TECH-140 TECH-300 TECH-310 TECH-350 scenario 21: validate prerequisites and complete one technology per round', () => {
  const ctx = createContext(testRuleset(), { checkInvariants: true, allowDebug: false });
  const { state } = createGame(
    {
      seed: '42',
      mapSize: 'mapsize.small',
      mapType: 'maptype.continents',
      difficulty: 'diff.prince',
      players: [
        { civType: 'civ.rome', human: true },
        { civType: 'civ.korea', human: false },
      ],
      cityStateCount: 0,
      barbarians: 'off',
      villages: false,
      victories: { domination: true, science: true, culture: true },
      religionLimit: 'standard',
      startQuality: 'balanced',
      flags: {},
    },
    ctx,
  );
  const tech = state.tech.civs[0]!;
  const initial = hashState(state);
  expect(
    applyCommand(state, { type: 'SetResearch', civ: 0, queue: ['tech.writing'] }, ctx),
  ).toMatchObject({
    ok: false,
    params: { tech: 'tech.writing', prerequisite: 'tech.pottery' },
  });
  expect(hashState(state)).toBe(initial);
  const queue = researchPath(state, ctx.rules, 0, 'tech.writing');
  expect(queue).toEqual(['tech.astrology', 'tech.pottery', 'tech.writing']);
  expect(applyCommand(state, { type: 'SetResearch', civ: 0, queue }, ctx).ok).toBe(true);
  const settler = Object.values(state.units).find(
    ({ owner, type }) => owner === 0 && type === 'unit.settler',
  )!;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: settler.id }, ctx).ok).toBe(true);

  function round() {
    expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx).ok).toBe(true);
    for (const civ of [1, 2])
      expect(applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx)).toMatchObject({
        ok: true,
      });
    const result = applyCommand(state, { type: 'EndTurn', civ: 3, force: true }, ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    return result.events;
  }

  round();
  expect(tech.lastScience).toBe(25);
  expect(tech.progress['tech.astrology']).toBe(25);
  expect(
    applyCommand(state, { type: 'SetResearch', civ: 0, queue: ['tech.pottery'] }, ctx).ok,
  ).toBe(true);
  round();
  expect(tech.progress).toMatchObject({ 'tech.astrology': 25, 'tech.pottery': 25 });
  expect(applyCommand(state, { type: 'SetResearch', civ: 0, queue }, ctx).ok).toBe(true);
  tech.overflow = 500;
  const completion = round().filter(
    ({ type }) => type === 'TechResearched' || type === 'CivEraEntered',
  );
  expect(completion).toMatchObject([
    { type: 'TechResearched', civ: 0, tech: 'tech.astrology', cause: 'research' },
    { type: 'CivEraEntered', civ: 0, era: 'era.ancient' },
  ]);
  expect(tech.queue).toEqual(['tech.pottery', 'tech.writing']);
  expect(tech.progress['tech.astrology']).toBeUndefined();
  expect(tech.progress['tech.pottery']).toBe(25);
  expect(tech.overflow).toBe(160);
  expect(checkInvariants(state, ctx)).toEqual([]);
});

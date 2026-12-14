import { expect, test } from 'vitest';
import { personValue, recruitGreatPeople, useGreatPeople } from '#ai/greatPeople.ts';
import { initialMemory } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gSgAgBgPgCg.g.gT'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      T: { owner: 1, type: 'unit.settler' },
      A: { owner: 0, type: 'unit.swordsman' },
      B: { owner: 0, type: 'unit.swordsman' },
      C: { owner: 0, type: 'unit.swordsman' },
      P: { owner: 0, type: 'unit.great_general' },
    },
  });
  const { state, ctx, units } = f;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.ai[0] = { ...initialMemory(state.meta.turn), focus: 'domination' };
  state.tech.civs[0] = {
    known: ['tech.mathematics'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const view = () => aiView(state, 0, ctx);
  const commands: Command[] = [];
  const attempt = (command: Command) => {
    if (!applyCommand(state, command, ctx).ok) return false;
    commands.push(command);
    return true;
  };
  return { ...f, view, commands, attempt };
}

test('WP-124h-AC1 AI-770 scenario 44: recruit Crassus and pass Artists without slots', () => {
  const { state, ctx, view, commands, attempt } = fixture();
  state.greatPeople.offers['gp.great_artist'] = ['person.valmiki', 'person.homer'];
  state.greatPeople.offers['gp.great_merchant'] = ['person.marcus_crassus'];
  state.greatPeople.points[0] = { 'gp.great_artist': 250, 'gp.great_merchant': 250 };
  expect(personValue(view(), 'person.marcus_crassus')).toBe(205);
  recruitGreatPeople(0, view, attempt, attempt);
  expect(commands).toEqual([
    { type: 'RecruitGreatPerson', civ: 0, person: 'person.marcus_crassus' },
    { type: 'PassGreatPerson', civ: 0, person: 'person.homer' },
    { type: 'PassGreatPerson', civ: 0, person: 'person.valmiki' },
  ]);
  expectInvariants(state, ctx);
});

test('WP-124h-AC2 AI-780 scenario 45: patronage preserves half the surplus above reserve', () => {
  for (const gold of [514, 515]) {
    const { state, ctx, view, commands, attempt } = fixture();
    state.ai[0]!.focus = 'science';
    state.eras.world = 'era.classical';
    state.civs[0]!.gold = gold * 10;
    state.greatPeople.offers['gp.great_scientist'] = ['person.euclid'];
    state.greatPeople.points[0] = { 'gp.great_scientist': 150 };
    recruitGreatPeople(0, view, attempt, attempt);
    expect(commands).toEqual(
      gold === 515
        ? [{ type: 'PatronizeGreatPerson', civ: 0, person: 'person.euclid', currency: 'gold' }]
        : [],
    );
    expectInvariants(state, ctx);
  }
});

test('WP-124h-AC1 AI-770 scenario 44: planned slots have value and inland Admirals do not', () => {
  const { state, view } = fixture();
  const city = state.civs[0]!.capital!;
  expect(personValue(view(), 'person.valmiki')).toBe(0);
  expect(personValue(view(), 'person.artemisia')).toBe(0);
  state.ai[0]!.cityPlans[city] = { 1: 'dist.theater_square' };
  expect(personValue(view(), 'person.valmiki')).toBeGreaterThan(0);
});

test('WP-124h-AC3 AI-790 GP-710: activate from city territory when the center is occupied', () => {
  const { state, ctx, units, tiles } = makeState(['gSgTgPg.'], {
    units: {
      S: [
        { owner: 0, type: 'unit.settler' },
        { owner: 0, type: 'unit.builder' },
      ],
      P: { owner: 0, type: 'unit.great_merchant' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  expect(state.map.tiles[tiles.T!]!.city).toBe(city);
  const unit = units.P!;
  const person = 'person.marcus_crassus';
  state.greatPeople.units[unit] = { person };
  state.greatPeople.claimed[person] = { civ: 0, city, turn: state.meta.turn };
  const commands: Command[] = [];
  useGreatPeople(
    0,
    () => aiView(state, 0, ctx),
    (command) => {
      if (!applyCommand(state, command, ctx).ok) return false;
      commands.push(command);
      return true;
    },
  );
  expect(commands).toEqual([
    { type: 'MoveUnit', civ: 0, unit, path: [tiles.T!] },
    { type: 'ActivateGreatPerson', civ: 0, unit },
  ]);
  expectInvariants(state, ctx);
});

test('WP-124h-AC3 AI-790 scenario 46: the General retires for three nearby units, not two', () => {
  for (const three of [false, true]) {
    const { state, ctx, units, tiles, view, commands, attempt } = fixture();
    const unit = units.P!;
    const person = 'person.hannibal_barca';
    state.greatPeople.units[unit] = { person };
    state.greatPeople.claimed[person] = {
      civ: 0,
      city: state.civs[0]!.capital,
      turn: state.meta.turn,
    };
    if (!three) state.units[units.A!]!.tile = tiles.T!;
    useGreatPeople(0, view, attempt);
    expect(commands.some(({ type }) => type === 'ActivateGreatPerson')).toBe(three);
    expect(!!state.units[unit]).toBe(!three);
    expectInvariants(state, ctx);
  }
});

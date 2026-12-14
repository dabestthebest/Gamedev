import { expect, test } from 'vitest';
import { personValue, recruitGreatPeople, useGreatPeople } from '#ai/greatPeople.ts';
import { initialMemory } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, referenceUnitRoute } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-124h-AC2 AI-780: recruiting refreshes the quote for another Scientist', () => {
  const { state, ctx, view, commands, attempt } = fixture();
  state.ai[0]!.focus = 'science';
  state.eras.world = 'era.classical';
  state.greatPeople.claimed['person.hypatia'] = { civ: 1, city: null, turn: state.meta.turn };
  state.greatPeople.offers['gp.great_scientist'] = ['person.euclid', 'person.aryabhata'];
  state.greatPeople.points[0] = { 'gp.great_scientist': 250 };
  const quote = () =>
    view()
      .greatPeople()
      .offers()
      .find(({ cls }) => cls === 'gp.great_scientist')!
      .offers.find(({ person }) => person === 'person.aryabhata')!.gold.total;
  const before = quote();
  expect(personValue(view(), 'person.aryabhata')).toBeGreaterThan(0);
  const gold = 2 * before + view().greatPeople().reserve;
  state.civs[0]!.gold = gold;
  recruitGreatPeople(0, view, attempt, (command) => {
    expect(quote()).toBeGreaterThan(before);
    return attempt(command);
  });
  expect(commands).toEqual([{ type: 'RecruitGreatPerson', civ: 0, person: 'person.euclid' }]);
  expect(state.civs[0]!.gold).toBe(gold);
  expectInvariants(state, ctx);
});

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

test('WP-124h-AC3 AI-790: an obsolete General travels to city territory to retire', () => {
  const { state, ctx, units, tiles, view, commands, attempt } = fixture();
  const unit = units.P!;
  const person = 'person.boudica';
  state.greatPeople.units[unit] = { person };
  state.greatPeople.claimed[person] = {
    civ: 0,
    city: state.civs[0]!.capital,
    turn: state.meta.turn,
  };
  for (const id of [units.A!, units.B!, units.C!]) state.units[id]!.type = 'unit.infantry';
  useGreatPeople(0, view, attempt);
  expect(commands).toEqual([
    { type: 'MoveUnit', civ: 0, unit, path: [tiles.B!, tiles.A!] },
    { type: 'ActivateGreatPerson', civ: 0, unit },
  ]);
  expectInvariants(state, ctx);
});

test('WP-124h-AC3 AI-790: a Great Person searches for a safe detour', () => {
  const { state, ctx, units, tiles } = makeState(
    Array.from({ length: 9 }, (_, r) =>
      r === 3 ? ' gPg.g.gSgWg.g.g.gT' : (r % 2 ? ' ' : '') + 'g.'.repeat(9),
    ),
    {
      units: {
        P: { owner: 0, type: 'unit.great_merchant' },
        S: { owner: 0, type: 'unit.scout' },
        W: { owner: 3, type: 'unit.warrior' },
      },
    },
  );
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) =>
      revealTiles(
        state,
        active,
        0,
        state.map.tiles.map((_, tile) => tile),
      ),
    { logged: new Set(), depthMax: 16, deliver: true },
  );
  const unit = state.units[units.P!]!;
  const goals = [tiles.T!];
  const shortest = referenceUnitRoute(state, ctx, 0, unit.type, unit.tile, goals, {
    unitId: unit.id,
    maxTurns: 81,
  });
  const people = aiView(state, 0, ctx).greatPeople();
  const detour = people.route(unit, goals);
  expect(shortest).not.toBeNull();
  expect(detour?.path.at(-1)?.tile).toBe(tiles.T);
  expect(shortest!.path.some(({ tile }) => people.distance(tile, tiles.W!) <= 3)).toBe(true);
  expect(detour!.path.every(({ tile }) => people.distance(tile, tiles.W!) > 3)).toBe(true);
  expectInvariants(state, ctx);
});

test('WP-124h-AC3 AI-790 scenario 46: Nelson retires in Harbor territory without moving away from the fleet', () => {
  const { state, ctx, units, tiles } = makeState(['gSgHgP~A~B~.', ' g.g.g.~C~.~.'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      P: { owner: 0, type: 'unit.great_admiral' },
      A: { owner: 0, type: 'unit.galley' },
      B: { owner: 0, type: 'unit.galley' },
      C: { owner: 0, type: 'unit.galley' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const harbor = tiles.A!;
  for (const tile of [tiles.H!, tiles.P!, harbor])
    Object.assign(state.map.tiles[tile]!, { city, owner: 0 });
  state.districts.byTile[harbor] = {
    tile: harbor,
    city,
    type: 'dist.harbor',
    builtAs: 'dist.harbor',
    complete: true,
    pillaged: false,
    hp: 0,
    progress: 0,
    cost: 0,
    strikeTurn: null,
    buildings: [],
  };
  const unit = units.P!;
  const person = 'person.horatio_nelson';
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
  expect(commands).toEqual([{ type: 'ActivateGreatPerson', civ: 0, unit }]);
  for (const ship of [units.A!, units.B!, units.C!])
    expect(state.units[ship]!.xp).toBeGreaterThan(0);
  expectInvariants(state, ctx);
});

test('WP-124h-AC3 AI-790: an unassigned General approaches the largest connected group', () => {
  const { state, ctx, units, tiles, view, commands, attempt } = fixture();
  const unit = units.P!;
  const person = 'person.hannibal_barca';
  state.greatPeople.units[unit] = { person };
  state.greatPeople.claimed[person] = {
    civ: 0,
    city: state.civs[0]!.capital,
    turn: state.meta.turn,
  };
  state.units[units.C!]!.tile = tiles.T!;
  state.units[unit]!.tile = tiles.T! - 1;
  useGreatPeople(0, view, attempt);
  expect(commands).toEqual([{ type: 'MoveUnit', civ: 0, unit, path: [5, 4, 3, tiles.B!] }]);
  expectInvariants(state, ctx);
});

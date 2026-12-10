import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import greatPeople from '#rules/greatpeople/system.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function greatPeopleSmokeSave() {
  const { state, ctx, units, tiles } = makeState(['gSgAg.g.g.'], {
    rules: loadRuleset(),
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  greatPeople.init(state, ctx);
  const result = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  if (!result.ok) throw new Error(result.reason);
  const tile = tiles.A!;
  state.districts.byTile[tile] = {
    tile,
    city: state.civs[0]!.capital!,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    complete: true,
    cost: 540,
    progress: 540,
    hp: 100,
    pillaged: false,
    strikeTurn: null,
    buildings: [],
  };
  state.religion.pantheons[0] = 'bel.fertility_rites';
  state.greatPeople.points[0]!['gp.great_scientist'] = 250;
  state.civs[0]!.gold = 6000;
  state.civs[0]!.faith = 6000;
  return createSave(
    state,
    { name: 'Great People smoke', gameId: 'great-people-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

export function greatPeopleActivationSmokeSave() {
  const { state, ctx, units } = makeState(['gEgHgGg.g.g.gS'], {
    rules: loadRuleset(),
    units: {
      E: { owner: 0, type: 'unit.great_scientist' },
      H: { owner: 0, type: 'unit.great_engineer' },
      G: { owner: 0, type: 'unit.great_general' },
      S: { owner: 0, type: 'unit.settler' },
    },
  });
  greatPeople.init(state, ctx);
  const result = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  if (!result.ok) throw new Error(result.reason);
  for (const [unit, person] of [
    [units.E!, 'person.euclid'],
    [units.H!, 'person.imhotep'],
    [units.G!, 'person.hannibal_barca'],
  ] as const) {
    state.greatPeople.units[unit] = { person };
    state.greatPeople.claimed[person] = { civ: 0, city: state.civs[0]!.capital, turn: 1 };
  }
  return createSave(
    state,
    {
      name: 'Great Person activation',
      gameId: 'great-people-activation',
      buildId: 'test',
      playSeconds: 0,
    },
    'quick',
  );
}

import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { viewOf } from '#rules/diplomacy/selectors.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function missionarySmokeSave(withRecruitmentHistory = false) {
  const { state, ctx, units, tiles } = makeState(['gSgHg.g.g.g.gYgM'], {
    rules: loadRuleset(),
    units: {
      S: { owner: 0, type: 'unit.settler' },
      Y: { owner: 1, type: 'unit.settler' },
      M: { owner: 0, type: 'unit.missionary' },
    },
  });
  for (const [civ, unit] of [
    [0, units.S!],
    [1, units.Y!],
  ] as const) {
    state.meta.activeCiv = civ;
    const result = applyCommand(state, { type: 'FoundCity', civ, unit }, ctx);
    if (!result.ok) throw new Error(result.reason);
  }
  state.meta.activeCiv = 0;
  state.civs[1]!.leader = 'ldr.seondeok';
  const home = state.civs[0]!.capital!;
  const foreign = state.civs[1]!.capital!;
  state.cities[foreign]!.customName = 'Mission Bay';
  const buddhism = 'religion.buddhism';
  const islam = 'religion.islam';
  for (const [id, founder, holyCity] of [
    [buddhism, 0, home],
    [islam, 1, foreign],
  ] as const) {
    state.religion.religions[id] = {
      id,
      founder,
      holyCity,
      beliefs: [],
      customName: null,
      enhanced: false,
      founded: 1,
    };
    Object.assign(state.religion.cities[holyCity]!, {
      pressure: { [id]: 200, ...(id === buddhism ? { [islam]: 80 } : {}) },
      followers: { [id]: 1 },
      majority: id,
    });
  }
  const tile = tiles.H!;
  state.districts.byTile[tile] = {
    tile,
    city: home,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    complete: true,
    cost: 540,
    progress: 540,
    hp: 100,
    pillaged: false,
    strikeTurn: null,
    buildings: [{ id: 'bld.shrine', builtAs: 'bld.shrine', pillaged: false, turn: 1 }],
  };
  state.units[units.M!]!.charges = 2;
  state.religion.missionaries[units.M!] = { religion: buddhism, strength: 100 };
  addPair(state, pairKey(0, 1)).met = 1;
  viewOf(state, 1, 0)!.promises.push({
    kind: 'promise.stop_converting',
    made: 1,
    until: 30,
    state: 'active',
  });
  state.civs[0]!.faith = 5000;
  if (withRecruitmentHistory) {
    const person = 'person.euclid';
    state.greatPeople.claimed[person] = { civ: 1, city: foreign, turn: 1 };
    const offers = state.greatPeople.offers['gp.great_scientist'];
    if (offers)
      state.greatPeople.offers['gp.great_scientist'] = offers.filter((id) => id !== person);
  }
  return createSave(
    state,
    { name: 'Missionary smoke', gameId: 'missionary-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}

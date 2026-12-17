import { initialMemory } from '#ai/posture.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { setPopulation } from '#rules/cities/economy.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { initCityDefense } from '#rules/combat/cityDefense.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { beginWar } from '#rules/diplomacy/warLifecycle.ts';
import { appendBuilding } from '#rules/districts/buildings.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialVisibility, revealTiles } from '#rules/visibility/memory.ts';
import type { TechId } from '#rules/state/ids.ts';
import { dispatch, expectInvariants, loadMapFixture } from './makeState.ts';

export function loadAIScenario(id: string, walls: 'ancient' | 'medieval' = 'medieval') {
  const fixture = loadMapFixture(id);
  const { state, ctx, units, tiles } = fixture;
  const { activeCiv, turn } = state.meta;
  const setup = (apply: Parameters<typeof transact<Ruleset>>[3]) =>
    transact(state, ctx, [], apply, { deliver: false, logged: new Set(), depthMax: 1 });
  const positions = Object.values(state.units).map(({ id, tile }) => ({ id, tile }));

  function found(label: string) {
    const unit = state.units[units[label]!]!;
    state.meta.activeCiv = unit.owner;
    state.meta.phase = state.civs[unit.owner]!.isHuman ? 'player' : 'ai';
    const result = dispatch(fixture, { type: 'FoundCity', civ: unit.owner, unit: unit.id });
    if (!result.ok) throw new Error(`${id}: founding at ${label}: ${result.reason}`);
    const city = state.cities[state.map.tiles[tiles[label]!]!.city!]!;
    cities[label] = city.id;
    return city;
  }

  function techs(...known: TechId[]) {
    state.tech.civs[activeCiv] = {
      known,
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  }

  function war() {
    addPair(state, '0:1').met = turn;
    setup((t) => beginWar(state, t, 1, 0, 'casus.surprise'));
  }

  function attackPosture() {
    state.ai[activeCiv] = {
      ...initialMemory(turn),
      posture: 'attack',
      warTarget: 0,
    };
  }

  const cities: Record<string, number> = {};
  switch (id) {
    case 'ai-s01':
      found('B').hp = 0;
      war();
      break;
    case 'ai-s02':
    case 'ai-s03':
    case 'ai-s07':
      war();
      break;
    case 'ai-s05':
      found('C');
      found('X');
      war();
      break;
    case 'ai-s06': {
      const city = found('X');
      setup((t) => {
        appendBuilding(state, t, city, 'bld.ancient_walls');
        if (walls === 'medieval') appendBuilding(state, t, city, 'bld.medieval_walls');
        initCityDefense(state, t, city);
      });
      war();
      attackPosture();
      break;
    }
    case 'ai-s08':
      techs();
      break;
    case 'ai-s10': {
      const city = found('C');
      for (const label of ['A', 'B']) {
        const tile = state.map.tiles[tiles[label]!]!;
        tile.owner = activeCiv;
        tile.city = city.id;
      }
      techs('tech.pottery', 'tech.writing');
      break;
    }
    case 'ai-s11': {
      const city = found('C');
      setup((t) => setPopulation(state, t, city, 10, 'grant'));
      techs('tech.pottery', 'tech.irrigation');
      break;
    }
    case 'ai-s12':
      setup((t) => {
        cities.C = createCityStateCity(state, t, activeCiv, tiles.C!, []);
      });
      state.cityStates.states[activeCiv] = {
        type: state.civs[activeCiv]!.cityStateType!,
        city: cities.C!,
        envoys: {},
        suzerain: null,
        quests: {},
        firstMet: null,
        questEmptied: {},
        directWars: [],
        envoysAtConquest: {},
        levy: null,
        levyReadyTurn: 0,
      };
      break;
    case 'ai-s14':
      war();
      techs('tech.sailing', 'tech.shipbuilding');
      break;
    case 'ai-s15':
      found('C');
      techs('tech.mining', 'tech.bronze_working', 'tech.iron_working');
      break;
    case 'ai-s16':
      state.civs[activeCiv]!.leader = 'ldr.seondeok';
      break;
    case 'ai-s17':
      found('P');
      found('X');
      war();
      attackPosture();
      techs(
        'tech.sailing',
        'tech.shipbuilding',
        'tech.mining',
        'tech.bronze_working',
        'tech.iron_working',
      );
      break;
  }

  state.meta.activeCiv = activeCiv;
  state.meta.phase = 'ai';
  for (const { id, tile } of positions) {
    const unit = state.units[id];
    if (unit) unit.tile = tile;
  }
  initialVisibility(state, ctx);
  if (id === 'ai-s17')
    setup((t) =>
      revealTiles(
        state,
        t,
        activeCiv,
        state.map.tiles.map((_, tile) => tile),
      ),
    );
  expectInvariants(state, ctx);
  return { ...fixture, cities };
}

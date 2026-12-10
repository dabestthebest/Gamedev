import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { pick, rngFor, shuffle } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { spawn } from '#rules/cities/production.ts';
import { initCityDefense } from '#rules/combat/cityDefense.ts';
import { appendBuilding } from '#rules/districts/buildings.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { MapGenResult } from '#rules/mapgen/types.ts';
import { createCityReligion } from '#rules/religion/followers.ts';
import type { CityStateTypeId } from '#rules/state/ids.ts';
import type { GameSetup } from '#rules/state/types.ts';
import { createUnit } from '#rules/units/placement.ts';
import { improveTerritory } from './economy.ts';

export function selectCityStates(setup: GameSetup, rules: Ruleset, siteCount: number) {
  const roster = Object.entries(rules.cityStates ?? {});
  const rng = rngFor(setup.seed, 'setup', 'citystates');
  const kinds = shuffle(rng, Object.keys(rules.cityStateKinds ?? {}));
  const picks = kinds.map(
    (kind) =>
      pick(
        rng,
        roster.filter(([, row]) => row.type === kind),
      )[0],
  );
  const rest = shuffle(
    rng,
    roster.map(([id]) => id).filter((id) => !picks.includes(id)),
  );
  return [...picks, ...rest].slice(
    0,
    Math.min(setup.cityStateCount, siteCount),
  ) as CityStateTypeId[];
}

export function initCityStates(state: GameState, ctx: RulesContext<Ruleset>, map: MapGenResult) {
  for (const civ of state.civs) {
    if (civ.kind === 'major') {
      state.cityStates.influence[civ.id] = { points: 0, unspent: 0 };
      continue;
    }
    if (civ.kind !== 'cityState' || civ.cityStateType === null) continue;
    const tile = map.cityStateSites[civ.id - state.meta.setup.players.length]!;
    const { width } = state.map;
    const center = toAxial(tileOffset(tile, width));
    const luxuries = state.map.tiles.flatMap(({ owner, resource }, index) =>
      owner === null &&
      resource &&
      ctx.rules.records[resource]?.class === 'luxury' &&
      hexDistance(center, toAxial(tileOffset(index, width))) === 2
        ? [index]
        : [],
    );
    const city = createCityStateCity(state, ctx, civ.id, tile, luxuries);
    const record = state.cities[city]!;
    appendBuilding(state, ctx, record, 'bld.ancient_walls');
    initCityDefense(state, ctx, record);
    createCityReligion(state, ctx, city);
    for (const type of ['unit.warrior', 'unit.archer'] as const) {
      const at = spawn(state, ctx.rules, record, type);
      if (
        at === undefined ||
        createUnit(state, ctx, {
          owner: civ.id,
          type,
          tile: at,
          cause: 'start',
          charges: 0,
          xpBonusPct: 0,
          movesBonus: 0,
          homeCity: null,
        }) === null
      )
        throw new Error(`ERR_UNITS_NO_SPACE: civ ${civ.id}, ${type}`);
    }
    improveTerritory(state, ctx, civ.id, false);
    state.cityStates.states[civ.id] = {
      type: civ.cityStateType,
      city,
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
  }
}

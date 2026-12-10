import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { clearRazedSite } from '#rules/tiles/sites.ts';
import { buildingTileEffects, grantBuildings } from './buildings.ts';
import { pillage } from './pillage.ts';
import { setPin } from './pins.ts';
import { districtProject, projectCost } from './projects.ts';

const system = {
  id: 'districts',
  order: 90,
  commands: { Pillage: pillage, SetPin: setPin },
  reactions: {
    EffectGranted(state, { target, effect, source }, ctx) {
      if (target.kind !== 'city' || effect.kind !== 'building') return;
      const city = state.cities[target.city];
      if (city) grantBuildings(state, ctx, city, effect, source);
    },
    ProjectCompleted(state, { city, project, civ }, ctx) {
      const record = state.cities[city];
      const row = districtProject(ctx.rules, project);
      if (!record || record.owner !== civ || typeof row?.gpClass !== 'string') return;
      const cost = projectCost(state, ctx.rules, record, project);
      const amount = Math.floor(
        (cost * (ctx.rules.constants.DIST?.DISTRICT_PROJECT_GPP_PCT ?? 10)) / 100,
      );
      ctx.emit(
        {
          type: 'EffectGranted',
          target: { kind: 'civ', civ },
          effect: {
            kind: 'gpPoints',
            scope: 'civ',
            params: { class: row.gpClass, amount },
            when: [],
          },
          source: { kind: 'district', id: project, civ, city },
        },
        { tiles: [], civs: [civ], global: false },
      );
    },
    DistrictCaptured(state, { tile }) {
      const district = state.districts.byTile[tile];
      if (district?.type !== 'dist.encampment' || !district.complete || district.hp !== 0) return;
      district.pillaged = true;
      for (const building of district.buildings) building.pillaged = true;
    },
    CityTransferred(state, { city, to }, { rules }) {
      const civType = state.civs[to]?.civType;
      for (const district of Object.values(state.districts.byTile)) {
        if (district.city !== city) continue;
        const row = rules.records[district.builtAs];
        if (typeof row?.replaces === 'string')
          district.type =
            row.civ === civType ? district.builtAs : (row.replaces as typeof district.type);
        for (const building of district.buildings) {
          const record = rules.records[building.builtAs];
          if (typeof record?.replaces === 'string')
            building.id =
              record.civ === civType ? building.builtAs : (record.replaces as typeof building.id);
        }
      }
    },
    CityRemoved(state, { city, owner }, ctx) {
      for (const { tile, city: districtCity } of Object.values(state.districts.byTile)) {
        if (districtCity !== city) continue;
        delete state.districts.byTile[tile];
        const fields = clearRazedSite(state, tile);
        ctx.emit(
          { type: 'TileChanged', tile, fields: [...fields, 'district'] },
          { tiles: [tile], civs: [owner], global: false },
        );
      }
    },
  },
  settle: null,
  invariants: [],
  roundSteps: {},
  effectProviders: [buildingTileEffects],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: [typeof buildingTileEffects];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

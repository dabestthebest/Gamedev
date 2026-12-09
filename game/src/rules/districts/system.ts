import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { grantBuildings } from './buildings.ts';
import { pillage } from './pillage.ts';
import { districtProject, projectCost } from './projects.ts';

const system = {
  id: 'districts',
  order: 90,
  commands: { Pillage: pillage },
  deferredCommands: ['SetPin'],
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
  },
  settle: null,
  invariants: [],
  roundSteps: {},
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

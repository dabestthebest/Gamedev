import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { wonderEffects } from './effects.ts';
import { removeWonderSite } from './sites.ts';

const system = {
  id: 'wonders',
  order: 100,
  commands: {},
  reactions: {
    CityTransferred(state, { city, from, to }, ctx) {
      for (const [tile, site] of Object.entries(state.wonders.sites)) {
        if (site.city === city) removeWonderSite(state, ctx, Number(tile), from);
      }
      for (const built of Object.values(state.wonders.built)) {
        if (built.city === city) built.civ = to;
      }
    },
    CityRemoved(state, { city, owner }, ctx) {
      for (const [tile, site] of Object.entries(state.wonders.sites)) {
        if (site.city === city) removeWonderSite(state, ctx, Number(tile), owner, true);
      }
    },
  },
  settle: null,
  invariants: [],
  roundSteps: {},
  effectProviders: [wonderEffects],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: [typeof wonderEffects];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

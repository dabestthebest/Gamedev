import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import { isPassableLand, isWorkable } from '#rules/map/selectors.ts';
import type { InvariantError } from '#rules/state/invariants.ts';
import { buildImprovement, harvestResource, removeFeature } from './improvements.ts';
import { buildRoad, repairImprovement } from './infrastructure.ts';

function tileInvariants(state: Readonly<GameState>, ctx: RulesContext<Ruleset>): InvariantError[] {
  const errors: InvariantError[] = [];
  for (const [at, tile] of state.map.tiles.entries()) {
    if (tile.pillaged && tile.improvement === null)
      errors.push({
        system: 'tiles',
        code: 'pillaged',
        message: `Tile ${at} has no improvement to pillage`,
      });
    if (tile.road && (!isPassableLand(state, at) || tile.naturalWonder))
      errors.push({ system: 'tiles', code: 'road', message: `Tile ${at} cannot have a road` });
    if (
      tile.improvement &&
      (!isWorkable(state, at) ||
        tile.naturalWonder ||
        ctx.rules.records[tile.improvement]?.buildable !== true)
    )
      errors.push({
        system: 'tiles',
        code: 'improvement',
        message: `Tile ${at} cannot have an improvement`,
      });
  }
  return errors;
}

const system = {
  id: 'tiles',
  order: 50,
  commands: {
    BuildImprovement: buildImprovement,
    RemoveFeature: removeFeature,
    HarvestResource: harvestResource,
    BuildRoad: buildRoad,
    RepairImprovement: repairImprovement,
  },
  reactions: {
    EffectGranted(state, { target, effect }) {
      const { amount } = effect.params;
      if (
        target.kind !== 'civ' ||
        typeof amount !== 'number' ||
        (effect.kind !== 'builderCharges' &&
          !(effect.kind === 'grant' && effectAppliers.grant(effect.params, 'builderCharges')))
      )
        return;
      for (const unit of Object.values(state.units))
        if (unit.owner === target.civ && unit.type === 'unit.builder') unit.charges += amount;
    },
  },
  settle: null,
  invariants: [tileInvariants],
  roundSteps: {},
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

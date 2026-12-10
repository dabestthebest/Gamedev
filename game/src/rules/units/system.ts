import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { isLand } from '#rules/map/selectors.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import { disband } from './disband.ts';
import { grantPromotionLevel } from './experience.ts';
import { applyGreatPersonRangeGrant } from './greatPersonGrants.ts';
import { healUnits } from './healing.ts';
import { setUnitOrder } from './orders.ts';
import { canFortify } from './placement.ts';
import { promote } from './promotions.ts';
import { shortages } from './supply.ts';
import { applyUnitGrant } from './unitGrants.ts';
import { upgradeUnit } from './upgrades.ts';

function refreshDedicationMovement(
  state: GameState,
  { civ }: { civ: CivId },
  ctx: RulesContext<Ruleset>,
) {
  for (const unit of Object.values(state.units)) {
    if (
      unit.owner !== civ ||
      (unit.type !== 'unit.builder' && ctx.rules.records[unit.type]?.replaces !== 'unit.builder')
    )
      continue;
    const max = maxMovement(state, ctx, unit);
    if (!unit.movementLocked && unit.moves > 0)
      unit.moves = Math.max(0, unit.moves + max - unit.maxMoves);
    unit.maxMoves = max;
  }
}

const system = {
  id: 'units',
  order: 70,
  commands: {
    Promote: promote,
    UpgradeUnit: upgradeUnit,
    SetUnitOrder: setUnitOrder,
    DisbandUnit: disband,
  },
  reactions: {
    EffectGranted(state, { source, target, effect }, ctx) {
      if (source.kind === 'greatPerson') applyGreatPersonRangeGrant(state, ctx, target, effect);
      const { kind, levels, domain } = effect.params;
      if (
        source.kind === 'wonder' &&
        target.kind === 'civ' &&
        effect.kind === 'grant' &&
        kind === 'promotionLevel' &&
        typeof levels === 'number'
      ) {
        for (const unit of Object.values(state.units)) {
          const row = ctx.rules.records[unit.type];
          if (
            unit.owner !== target.civ ||
            !row ||
            row.domain !== domain ||
            ctx.rules.records[String(row.class)]?.military !== true
          )
            continue;
          for (let i = 0; i < levels; i++) grantPromotionLevel(state, ctx, unit);
        }
      }
      applyUnitGrant(state, ctx, target, effect);
    },
    AgeStarted: refreshDedicationMovement,
    DedicationChosen: refreshDedicationMovement,
  },
  settle: null,
  invariants: [],
  roundSteps: {
    units(state: GameState, ctx: RulesContext<Ruleset>) {
      healUnits(state, ctx);
      const { turn } = state.meta;
      for (const unit of Object.values(state.units))
        unit.fortifyTurns =
          unit.createdTurn < turn &&
          isLand(state, unit.tile) &&
          canFortify(ctx.rules, unit) &&
          ![unit.movedTurn, unit.attackedTurn, unit.pillagedTurn].includes(turn)
            ? 1
            : 0;
      for (const civ of state.civs) {
        for (const { resource, unsupplied } of shortages(state, ctx, civ.id))
          ctx.emit(
            { type: 'ResourceShortage', civ: civ.id, resource, missingSlots: unsupplied.length },
            { tiles: [], civs: [civ.id], global: false },
          );
      }
      for (const unit of Object.values(state.units)) {
        if (unit.order?.kind === 'skip') unit.order = null;
        unit.maxMoves = maxMovement(state, ctx, unit);
        unit.moves = unit.maxMoves;
        unit.attacksThisTurn = 0;
        unit.movementLocked = false;
      }
    },
  },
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

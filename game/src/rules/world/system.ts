import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { reportBarbarianApproach } from '#rules/movement/approach.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { stepCamps } from './camps.ts';
import { clearCamp } from './clearCamp.ts';
import { checkAlpineTraining, discoverWonders, naturalWonderEffects } from './naturalWonders.ts';
import { stepRebels } from './rebels.ts';
import { sackCity } from './sack.ts';
import { chooseVillageReward, enterVillage } from './villages.ts';

const system = {
  id: 'world',
  order: 200,
  commands: { ChooseVillageReward: chooseVillageReward },
  reactions: {
    SackTriggered: sackCity,
    TilesRevealed: discoverWonders,
    UnitCreated(state, { unit, owner, tile, cause }, ctx) {
      if (cause === 'spawned' || cause === 'rebel')
        reportBarbarianApproach(state, ctx, unit, owner, tile, null);
    },
    UnitRemoved(state, { unit }) {
      delete state.world.homes[unit];
      state.world.alpineUnits = state.world.alpineUnits.filter((id) => id !== unit);
      for (const camp of Object.values(state.world.camps))
        if (camp.guard === unit) camp.guard = null;
    },
    UnitMoved(state, { unit, owner, path, cause }, ctx) {
      const moved = state.units[unit];
      if (!moved) return;
      if (cause !== 'expelled') checkAlpineTraining(state, ctx, moved, path);
      if (cause !== 'expelled' && cause !== 'route')
        for (const tile of path) enterVillage(state, ctx, moved, tile);
      if (unitSlot(ctx.rules, moved.type) !== 'military') return;
      const kind = state.civs[owner]?.kind;
      if (kind !== 'barbarian') {
        if (kind !== 'cityState')
          for (const tile of path) if (state.world.camps[tile]) clearCamp(state, ctx, tile, owner);
        return;
      }
      const tile = path.at(-1);
      if (tile === undefined || moved.embarked) return;
      const camp = state.world.camps[tile];
      if (camp?.guard === null) {
        camp.guard = unit;
        delete state.world.homes[unit];
      }
    },
    UnitsSwapped(state, { a, b }, ctx) {
      for (const id of [a, b]) {
        const unit = state.units[id];
        if (unit) {
          enterVillage(state, ctx, unit, unit.tile);
          checkAlpineTraining(state, ctx, unit, [unit.tile]);
        }
      }
    },
    CivEliminated(state, { civ }) {
      state.world.villageOffers[civ] = null;
    },
    CityRemoved(state, { city }) {
      for (const [unit, home] of Object.entries(state.world.homes))
        if (home.kind === 'city' && home.city === city) delete state.world.homes[Number(unit)];
    },
  },
  settle: null,
  invariants: [],
  effectProviders: [naturalWonderEffects],
  itemGates: [],
  blockers: null,
  init: null,
  roundSteps: {
    barbarians(state: Parameters<typeof stepCamps>[0], ctx: Parameters<typeof stepCamps>[1]) {
      stepCamps(state, ctx);
      stepRebels(state, ctx);
    },
  },
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: [typeof naturalWonderEffects];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;

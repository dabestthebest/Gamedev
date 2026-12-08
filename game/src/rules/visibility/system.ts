import { decodeBitset, hasBit } from '#core/bitset.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { refreshCiv } from './memory.ts';

const system = {
  id: 'visibility',
  order: 30,
  commands: {},
  reactions: {
    UnitCreated(state, { owner, unit }, ctx) {
      refreshCiv(state, ctx, owner, unit);
    },
  },
  settle(state, ctx) {
    for (const { id } of state.civs) refreshCiv(state, ctx, id, null);
  },
  invariants: [
    (state, ctx) => {
      const failures = [];
      for (const civ of state.civs) {
        if (civ.kind !== 'major') continue;
        let explored: Uint8Array;
        try {
          explored = decodeBitset(civ.explored, state.map.tiles.length);
        } catch {
          continue;
        }
        const visible = ctx.cache.visible.get(civ.id);
        for (const tile of state.map.tiles.keys()) {
          const exploredTile = hasBit(explored, tile);
          const visibleTile = visible?.has(tile) ?? false;
          if (
            (visibleTile && !exploredTile) ||
            !!civ.seen[tile] !== (exploredTile && !visibleTile)
          ) {
            failures.push({
              system: 'visibility',
              code: 'STATE_FOG',
              message: `Invalid fog for civ ${civ.id} at tile ${tile}`,
            });
          }
        }
      }
      return failures;
    },
  ],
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

import { createBitset, decodeBitset, hasBit } from '#core/bitset.ts';
import { tileNeighbour } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { isVisible, legalCommands, predict, reachablePaths } from '#rules/api.ts';
import type { GameState, createContext } from '#rules/api.ts';
import { neighbours } from '#rules/map/selectors.ts';

export function aiView(
  state: Readonly<GameState>,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
) {
  const { width, height, tiles } = state.map;
  const own = state.civs[civ];
  const visible = (tile: number) => isVisible(ctx, civ, tile);
  const bits =
    own?.kind === 'major'
      ? decodeBitset(own.explored, width * height)
      : createBitset(width * height);
  const scoutScore = (tile: number) => {
    let reveals = 0;
    for (const dir of [0, 1, 2, 3, 4, 5] as const) {
      const neighbour = tileNeighbour(tile, dir, width, height);
      if (neighbour !== null && !hasBit(bits, neighbour)) reveals++;
    }
    const hills = isVisible(ctx, civ, tile) && tiles[tile]!.relief === 'hills';
    return { reveals, hills: Number(hills) };
  };
  return {
    major: own?.kind === 'major',
    turn: state.meta.turn,
    memory: state.ai[civ],
    research: state.tech.civs[civ]?.queue ?? [],
    cities: Object.values(state.cities).filter(({ owner }) => owner === civ),
    settlers: Object.values(state.units).filter(
      ({ owner, type }) => owner === civ && type === 'unit.settler',
    ),
    explored: (tile: number) => hasBit(bits, tile),
    scouts: Object.values(state.units).filter(
      ({ owner, type }) => owner === civ && type === 'unit.scout',
    ),
    legal: () => legalCommands(state, civ, ctx),
    visible,
    scoutScore,
    raids:
      own?.kind === 'barbarian'
        ? {
            width,
            constants: ctx.rules.constants.AI,
            home: (id: number) => state.world.homes[id],
            cityTile: (id: number) => state.cities[id]?.tile,
            camps: () => Object.values(state.world.camps),
            ownUnit: (id: number) => (state.units[id]?.owner === civ ? state.units[id] : undefined),
            ownUnits: () => Object.values(state.units).filter(({ owner }) => owner === civ),
            visibleUnits: () => Object.values(state.units).filter(({ tile }) => visible(tile)),
            visibleCities: () => Object.values(state.cities).filter(({ tile }) => visible(tile)),
            tile: (index: number) => (visible(index) ? tiles[index] : undefined),
            neighbours: (index: number) => neighbours(state, index),
            type: (type: string) => ctx.rules.records[type],
            reachable: (id: number) => reachablePaths(state, ctx, id, visible),
            predict: (command: Parameters<typeof predict>[2]) => predict(state, ctx, command),
          }
        : null,
  };
}

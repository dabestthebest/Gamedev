import { createBitset, decodeBitset, hasBit } from '#core/bitset.ts';
import { tileNeighbour } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { isVisible, legalCommands } from '#rules/api.ts';
import type { GameState, createContext } from '#rules/api.ts';

export function aiView(
  state: Readonly<GameState>,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
) {
  const { width, height, tiles } = state.map;
  const own = state.civs[civ];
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
    visible: (tile: number) => isVisible(ctx, civ, tile),
    scoutScore,
  };
}

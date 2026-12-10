import { createBitset, decodeBitset, hasBit } from '#core/bitset.ts';
import { tileNeighbour } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  canPlunderTrader,
  isVisible,
  legalCommands,
  predict,
  reachablePaths,
  unitSlot,
  villageOfferPreview,
} from '#rules/api.ts';
import type { GameState, createContext } from '#rules/api.ts';
import { dangerSelector } from '#rules/combat/selectors.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { chooseVillageReward } from './villageRewards.ts';

export function aiView(
  state: Readonly<GameState>,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
) {
  const { width, height, tiles } = state.map;
  const own = state.civs[civ];
  const legal = () => legalCommands(state, civ, ctx);
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  const visible = (tile: number) => isVisible(ctx, civ, tile);
  const bits =
    own?.kind === 'major'
      ? decodeBitset(own.explored, width * height)
      : createBitset(width * height);
  const explored = (tile: number) => hasBit(bits, tile);
  let danger: ReturnType<typeof dangerSelector> | undefined;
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
    cities,
    settlers: Object.values(state.units).filter(
      ({ owner, type }) => owner === civ && type === 'unit.settler',
    ),
    explored,
    dangerTo: (unit: GameState['units'][number], tile: number) =>
      (danger ??= dangerSelector(state, civ, ctx, explored))(unit, tile),
    scouts: Object.values(state.units).filter(
      ({ owner, type }) => owner === civ && type === 'unit.scout',
    ),
    legal,
    villageChoice: () => {
      if (!state.world.villageOffers[civ]) return undefined;
      const choices = legal().flatMap((command) => {
        if (command.type !== 'ChooseVillageReward') return [];
        const preview = villageOfferPreview(state, ctx, civ, command.reward);
        return preview ? [{ command, preview }] : [];
      });
      const leader = own?.leader ? ctx.rules.records[own.leader] : undefined;
      const religionWeight =
        typeof leader?.religionWeight === 'number' ? leader.religionWeight / 10 : 1;
      const { AI } = ctx.rules.constants;
      const aggression = (state.ai[civ]?.numbers['pers.aggression'] ?? 100) / 100;
      const domination = state.ai[civ]?.focus === 'domination';
      const metHostile = state.civs.some((other) => {
        if (other.id === civ || !other.alive || other.kind !== 'major') return false;
        const pair = state.diplomacy.pairs[`${Math.min(civ, other.id)}:${Math.max(civ, other.id)}`];
        return pair?.met != null && (other.isHuman || pair.status === 'war');
      });
      const military = Object.values(state.units).filter(
        (unit) => unit.owner === civ && unitSlot(ctx.rules, unit.type) === 'military',
      ).length;
      const target = Math.min(
        AI?.MIL_CAP_MAX ?? 25,
        (AI?.MIL_CAP_BASE ?? 4) + (AI?.MIL_CAP_PER_CITY ?? 2) * cities.length,
        cities.length +
          Number(metHostile) +
          Math.floor(
            cities.length *
              (AI!.MIL_RESERVE_PER_CITY_PCT! / 100) *
              aggression *
              (domination ? AI!.MIL_DOMINATION_MULT! / 100 : 1),
          ),
      );
      return chooseVillageReward(
        choices,
        ctx.rules.order.reward ?? [],
        religionWeight,
        military > target,
      );
    },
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
            canPlunderTrader: (unit: GameState['units'][number]) =>
              visible(unit.tile) && canPlunderTrader(state, ctx, unit, civ),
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

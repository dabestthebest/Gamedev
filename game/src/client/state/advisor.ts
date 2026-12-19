import { hexRange, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  amenities,
  amenitySurplus,
  atWar,
  cityYields,
  eraTurnNotices,
  goldBalance,
  housingMultiplier,
  isMet,
  isVisible,
  isWater,
  lineOfSight,
  predict,
  reachablePaths,
  resourceVisible,
  runningDeals,
  supplyStatus,
  unitDefender,
  unitSlot,
} from '#rules/api.ts';
import type { createContext, GameState } from '#rules/api.ts';
import { strings } from './strings.ts';

type Warning = { id: string; subject: string; important: boolean; text: string };

function threatenedUnits(
  state: Readonly<GameState>,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  human: number,
) {
  const units = Object.values(state.units);
  const own = units.filter(({ owner }) => owner === human);
  const visible = (tile: number) => isVisible(ctx, human, tile);
  const memory = state.civs[human]?.seen ?? {};
  const observed = {
    ...state,
    map: {
      ...state.map,
      tiles: state.map.tiles.map((tile, index) => {
        if (visible(index)) return tile;
        const seen = memory[index];
        return {
          ...tile,
          relief: seen ? tile.relief : ('mountain' as const),
          feature: seen?.feature ?? null,
          resource: seen?.resource ?? null,
          improvement: seen?.improvement ?? null,
          pillaged: seen?.pillaged ?? false,
          road: seen?.road ?? false,
          owner: seen?.owner ?? null,
          city: null,
        };
      }),
    },
    units: Object.fromEntries(
      units
        .filter(({ owner, tile }) => owner === human || visible(tile))
        .map((unit) => [unit.id, unit]),
    ),
    districts: {
      ...state.districts,
      byTile: Object.fromEntries(
        Object.entries(state.districts.byTile).filter(([tile]) => visible(Number(tile))),
      ),
    },
    world: {
      ...state.world,
      camps: Object.fromEntries(
        Object.entries(state.world.camps).filter(([tile]) => visible(Number(tile))),
      ),
      villages: [
        ...state.world.villages.filter(visible),
        ...Object.entries(memory).flatMap(([tile, seen]) =>
          seen.village && !visible(Number(tile)) ? [Number(tile)] : [],
        ),
      ],
    },
  };
  const visibleEnemies = Object.values(observed.units).filter(
    (unit) => visible(unit.tile) && atWar(state, human, unit.owner),
  );
  const sightFrom = (unit: GameState['units'][number], tile: number) => {
    const sight = ctx.rules.records[unit.type]?.sight;
    return lineOfSight(
      observed,
      tile,
      unit.embarked
        ? (ctx.rules.constants.UNIT?.EMBARKED_SIGHT ?? 2)
        : typeof sight === 'number'
          ? sight
          : 1,
    );
  };
  const spotters = new Map<number, Set<number>>();
  function spotted(shooter: GameState['units'][number], target: number) {
    return visibleEnemies.some((unit) => {
      if (unit.owner !== shooter.owner || unit.id === shooter.id) return false;
      let tiles = spotters.get(unit.id);
      if (!tiles) {
        tiles = sightFrom(unit, unit.tile);
        spotters.set(unit.id, tiles);
      }
      return tiles.has(target);
    });
  }
  const { width, height, tiles } = observed.map;
  function seenByTerritory(owner: number, target: number) {
    return hexRange(toAxial(tileOffset(target, width)), 1).some((hex) => {
      const nearby = tileIndex(toOffset(hex), width, height);
      return nearby !== null && tiles[nearby]?.owner === owner;
    });
  }
  const damage = new Map<number, number>();
  for (const enemy of visibleEnemies) {
    const slot = unitSlot(ctx.rules, enemy.type);
    if (slot !== 'military' && slot !== 'ship') continue;
    const positions = reachablePaths(observed, ctx, enemy.id, (tile) => {
      if (visible(tile)) return true;
      const seen = memory[tile];
      return (
        !!seen &&
        !seen.camp &&
        (seen.owner === enemy.owner ||
          (seen.cityPopulation === null && seen.district !== 'dist.encampment'))
      );
    });
    positions.set(enemy.tile, { left: enemy.moves, path: [] });
    const row = ctx.rules.records[enemy.type]!;
    const ranged = ['uclass.ranged', 'uclass.siege', 'uclass.naval_ranged'].includes(
      String(row.class),
    );
    for (const target of own) {
      const city = state.map.tiles[target.tile]?.city;
      const district = state.districts.byTile[target.tile];
      if (
        (damage.get(target.id) ?? 0) >= target.hp ||
        unitDefender(observed, ctx.rules, target.tile, enemy.owner)?.id !== target.id ||
        (city != null && state.cities[city]?.tile === target.tile) ||
        (district?.type === 'dist.encampment' &&
          district.complete &&
          !district.pillaged &&
          district.hp > 0)
      )
        continue;
      const command = {
        type: ranged ? 'RangedAttack' : 'MeleeAttack',
        unit: enemy.id,
        civ: enemy.owner,
        target: target.tile,
      } as const;
      const territorySight = ranged && seenByTerritory(enemy.owner, target.tile);
      for (const [tile, { left }] of positions) {
        if (left <= 0) continue;
        const moved = tile !== enemy.tile;
        const from = moved
          ? {
              ...enemy,
              tile,
              moves: left,
              movedTurn: state.meta.turn,
              embarked: slot !== 'ship' && isWater(state, tile),
            }
          : enemy;
        let view = ctx;
        if (ranged) {
          if (
            !territorySight &&
            !spotted(enemy, target.tile) &&
            !sightFrom(from, tile).has(target.tile)
          )
            continue;
          view = {
            ...ctx,
            cache: {
              ...ctx.cache,
              visible: new Map(ctx.cache.visible).set(enemy.owner, new Set([target.tile])),
            },
          };
        }
        const prediction = predict(observed, view, command, from);
        if (!prediction) continue;
        damage.set(target.id, (damage.get(target.id) ?? 0) + prediction.expectedDamage);
        break;
      }
    }
  }
  return own.filter((unit) => (damage.get(unit.id) ?? 0) >= unit.hp);
}

export function advisorWarnings(
  state: Readonly<GameState>,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  human: number,
  turnStart: boolean,
) {
  const warnings: Warning[] = [];
  function add(
    id: string,
    subject: string,
    important: boolean,
    params: Record<string, string | number> = {},
    key?: string,
  ) {
    const name = id.replace(/[A-Z]/g, (letter) => '_' + letter).toUpperCase();
    const text = strings[key ?? 'ADVISOR_' + name];
    if (text)
      warnings.push({
        id,
        subject,
        important,
        text: text.replace(/\{(\w+)\}/g, (token, parameter: string) =>
          params[parameter] === undefined ? token : String(params[parameter]),
        ),
      });
  }
  const seat = state.civs[human];
  if (!seat?.alive || !seat.isHuman) return warnings;
  for (const unit of threatenedUnits(state, ctx, human))
    add('unitInDanger', 'unit:' + unit.id, true);
  const cities = Object.values(state.cities).filter(({ owner }) => owner === human);
  for (const city of cities) {
    const subject = 'city:' + city.id;
    const food = cityYields(state, ctx, city).food.total;
    if (food < 0 && city.food + food < 0) add('starvesNextTurn', subject, true);
    if (housingMultiplier(state, ctx, city) === 0) add('housingStopped', subject, false);
    if (amenitySurplus(state, ctx, city) < 0) add('amenitiesLow', subject, false);
    if (amenities(state, ctx, city).unrest) add('unrest', subject, true);
    const row = state.loyalty.cities[city.id];
    if (row) {
      const loy = ctx.rules.constants.LOY!;
      if (
        ['LOYAL', 'WAVERING', 'DISLOYAL'].some((level) => {
          const minimum = loy['LOYALTY_LEVEL_' + level + '_MIN']!;
          return row.value < minimum && row.value - row.lastDelta >= minimum;
        })
      )
        add('loyaltyWavering', subject, true);
    }
  }
  if (seat.gold + goldBalance(state, ctx, human).total < 0) {
    add('goldNegative', '', true);
    if (seat.deficitTurns >= 1)
      add('deficitDisband', '', true, {
        turns: Math.max(
          1,
          (ctx.rules.constants.CITY?.DEFICIT_DISBAND_TURNS ?? 3) - seat.deficitTurns,
        ),
      });
  }
  const payments = runningDeals(state)
    .flatMap(({ items }) => items)
    .reduce(
      (sum, { from, item }) =>
        sum + (from === human && item.kind === 'goldPerTurn' ? item.amount : 0),
      0,
    );
  if (payments > seat.gold) add('dealGoldShort', '', true);
  if (
    cities.some(({ worked }) =>
      worked.some((index) => {
        const tile = state.map.tiles[index];
        return (
          tile?.resource &&
          !tile.improvement &&
          resourceVisible(state, ctx.rules, tile.resource, human)
        );
      }),
    )
  ) {
    for (const unit of Object.values(state.units))
      if (unit.owner === human && unit.type === 'unit.builder' && unit.charges > 0 && !unit.order)
        add('builderIdle', 'unit:' + unit.id, false);
  }
  for (const { resource } of supplyStatus(state, ctx, human).shortages)
    add('strategicShortage', resource, true);
  const ui = ctx.rules.constants.UI;
  const known = (civ: number) => state.tech.civs[civ]?.known.length ?? 0;
  if (state.meta.turn >= (ui?.ADVISOR_TECH_BEHIND_FROM_TURN ?? 60)) {
    for (const { id, kind, alive } of state.civs)
      if (
        id !== human &&
        alive &&
        kind === 'major' &&
        isMet(state, human, id) &&
        known(id) - known(human) >= (ui?.ADVISOR_TECH_BEHIND_COUNT ?? 3)
      )
        add('techBehind', 'civ:' + id, false);
  }
  if (turnStart) {
    for (const notice of eraTurnNotices(state, ctx, human))
      if (notice.kind === 'eraNearThreshold') add(notice.kind, '', true, notice, notice.key);
  }
  return warnings;
}

export type AdvisorWarning = ReturnType<typeof advisorWarnings>[number];

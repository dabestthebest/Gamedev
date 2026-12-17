import { baseItemType } from '#data/itemFamily.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { Unit } from '#rules/state/types.ts';
import { unitSlot } from './placement.ts';
import { isUnsupplied } from './supply.ts';

export function healUnit(state: GameState, ctx: RulesContext<Ruleset>, unit: Unit, amount: number) {
  if (ctx.rules.records[unit.type]?.class === 'uclass.religious') return 0;
  if (isUnsupplied(state, ctx, unit)) {
    const tile = state.map.tiles[unit.tile]!;
    const city = tile.city === null ? undefined : state.cities[tile.city];
    const district = state.districts.byTile[unit.tile];
    const port = unitSlot(ctx.rules, unit.type) === 'ship' ? 'dist.harbor' : 'dist.encampment';
    const center = city?.owner === unit.owner && city.tile === unit.tile;
    const shelter =
      district?.complete &&
      baseItemType(ctx.rules, district.type) === port &&
      state.cities[district.city]?.owner === unit.owner;
    if (unit.embarked || (!center && !shelter)) return 0;
  }
  const gained = Math.max(
    0,
    Math.min(amount, (ctx.rules.constants.UNIT?.UNIT_MAX_HP ?? 100) - unit.hp),
  );
  unit.hp += gained;
  return gained;
}

export function healUnits(state: GameState, ctx: RulesContext<Ruleset>) {
  const { turn } = state.meta;
  const constants = ctx.rules.constants.UNIT;
  for (const unit of Object.values(state.units).sort((a, b) => a.owner - b.owner || a.id - b.id)) {
    if (unit.embarked || [unit.movedTurn, unit.attackedTurn, unit.pillagedTurn].includes(turn))
      continue;
    const tile = state.map.tiles[unit.tile]!;
    const district = state.districts.byTile[unit.tile];
    const ownDistrict = district?.complete && state.cities[district.city]?.owner === unit.owner;
    const districtType = ownDistrict ? baseItemType(ctx.rules, district.type) : undefined;
    const city = tile.city === null ? undefined : state.cities[tile.city];
    const ownCity = city?.owner === unit.owner && city.tile === unit.tile;
    let amount: number;
    if (state.civs[unit.owner]?.kind === 'barbarian') {
      amount =
        state.world.camps[unit.tile] && unitSlot(ctx.rules, unit.type) !== 'ship'
          ? ctx.rules.constants.WORLD!.BARB_CAMP_HEAL!
          : 0;
    } else if (unitSlot(ctx.rules, unit.type) === 'ship') {
      amount =
        ownCity || districtType === 'dist.harbor'
          ? (constants?.HEAL_SHIP_PORT ?? 30)
          : tile.owner === unit.owner
            ? (constants?.HEAL_SHIP_OWN ?? 20)
            : 0;
    } else {
      const pair =
        tile.owner === null
          ? undefined
          : state.diplomacy.pairs[
              `${Math.min(unit.owner, tile.owner)}:${Math.max(unit.owner, tile.owner)}`
            ];
      amount =
        ownCity || districtType === 'dist.encampment'
          ? (constants?.HEAL_OWN_DISTRICT ?? 20)
          : tile.owner === unit.owner || pair?.alliance
            ? (constants?.HEAL_FRIENDLY ?? 15)
            : (constants?.HEAL_OTHER ?? 10);
    }
    const gained = healUnit(state, ctx, unit, amount);
    if (gained)
      ctx.emit(
        { type: 'UnitHealed', unit: unit.id, amount: gained },
        {
          tiles: [unit.tile],
          civs: [unit.owner],
          global: false,
        },
      );
  }
}

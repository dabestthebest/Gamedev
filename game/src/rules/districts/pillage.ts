import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf } from '#rules/_generated/registry.ts';
import type { CommandHandler, Validation } from '#rules/engine/types.ts';
import { addGold } from '#rules/engine/treasury.ts';
import { isLand, neighbours, tileAt } from '#rules/map/selectors.ts';
import { atWar } from '#rules/movement/zoc.ts';
import { pillageImprovement, pillageTarget } from '#rules/tiles/pillage.ts';
import { healUnit } from '#rules/units/healing.ts';
import { unitSlot } from '#rules/units/placement.ts';

const refuse = (reason: string): Validation => ({ ok: false, reason, params: {} });

export const pillage: CommandHandler<CommandOf<'Pillage'>, Ruleset> = {
  validate(state, { unit: id, tile, civ }, ctx) {
    const unit = state.units[id]!;
    const slot = unitSlot(ctx.rules, unit.type);
    const land = slot === 'military' && isLand(state, tile) && unit.tile === tile;
    const coastal =
      slot === 'ship' &&
      ctx.rules.records[unit.type]?.class === 'uclass.naval_melee' &&
      isLand(state, tile) &&
      neighbours(state, unit.tile).includes(tile);
    if (unit.embarked || unit.moves <= 0 || (!land && !coastal))
      return refuse('ERR_UNITS_CANNOT_PILLAGE');
    if (state.civs[civ]?.kind === 'cityState') return refuse('ERR_CS_UNIT_FORBIDDEN');
    const owner = tileAt(state, tile)?.owner;
    if (owner == null || !atWar(state, civ, owner)) return refuse('ERR_DIST_NOT_AT_WAR');
    if (!pillageTarget(state, tile)) return refuse('ERR_DIST_NOTHING_TO_PILLAGE');
    return { ok: true };
  },
  apply(state, { unit: id, tile, civ }, ctx) {
    const improvement = pillageTarget(state, tile)!;
    const loot = pillageImprovement(state, ctx, tile, civ)!;
    const unit = state.units[id]!;
    const cheap = unit.promotions.includes('promo.depredation');
    unit.moves = Math.max(
      0,
      unit.moves - (cheap ? 4 : (ctx.rules.constants.UNIT?.PILLAGE_COST ?? 12)),
    );
    unit.pillagedTurn = state.meta.turn;
    unit.fortifyTurns = 0;
    const healed = healUnit(state, ctx, unit, ctx.rules.constants.UNIT?.PILLAGE_HEAL ?? 25);
    if (loot.gold > 0) addGold(state, ctx, civ, loot.gold, 'pillage');
    ctx.emit(
      {
        type: 'Pillaged',
        tile,
        target: 'improvement',
        id: improvement,
        by: civ,
        unit: id,
        loot,
        healed,
      },
      {
        tiles: [unit.tile, ...(tile === unit.tile ? [] : [tile])],
        civs: [civ, state.map.tiles[tile]!.owner!],
        global: false,
      },
    );
  },
  legal(state, civ, ctx) {
    return Object.values(state.units)
      .filter((unit) => unit.owner === civ)
      .flatMap((unit) =>
        [unit.tile, ...neighbours(state, unit.tile)]
          .map((tile): CommandOf<'Pillage'> => ({ type: 'Pillage', civ, unit: unit.id, tile }))
          .filter((cmd) => pillage.validate(state, cmd, ctx).ok),
      );
  },
};

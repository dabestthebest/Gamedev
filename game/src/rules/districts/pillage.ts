import { pctOf } from '#core/fixed.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, Validation } from '#rules/engine/types.ts';
import { addFaith, addGold } from '#rules/engine/treasury.ts';
import { isLand, neighbours, tileAt } from '#rules/map/selectors.ts';
import { atWar } from '#rules/movement/zoc.ts';
import { pillageImprovement, pillageTarget } from '#rules/tiles/pillage.ts';
import { healUnit } from '#rules/units/healing.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { districtEra } from './sites.ts';

const refuse = (reason: string): Validation => ({ ok: false, reason, params: {} });

function targetAt(state: Readonly<GameState>, tile: TileIndex) {
  const district = state.districts.byTile[tile];
  if (
    !district?.complete ||
    district.type === 'dist.city_center' ||
    district.type === 'dist.encampment'
  )
    return;
  const building = district.buildings.findLast((entry) => !entry.pillaged);
  if (building) return { target: 'building' as const, id: building.id, entry: building };
  if (!district.pillaged)
    return { target: 'district' as const, id: district.type, entry: district };
}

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
    if (!targetAt(state, tile) && !pillageTarget(state, tile))
      return refuse('ERR_DIST_NOTHING_TO_PILLAGE');
    return { ok: true };
  },
  apply(state, { unit: id, tile, civ }, ctx) {
    const districtTarget = targetAt(state, tile);
    const improvement = districtTarget ? null : pillageTarget(state, tile);
    const district = state.districts.byTile[tile];
    const constants = ctx.rules.constants.DIST;
    const loot = improvement
      ? pillageImprovement(state, ctx, tile, civ)!
      : { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
    if (districtTarget) {
      districtTarget.entry.pillaged = true;
      const kind = ctx.rules.records[district!.type]?.lootYield;
      if (
        state.civs[civ]?.kind === 'major' &&
        (kind === 'gold' || kind === 'faith' || kind === 'culture' || kind === 'science')
      ) {
        const base =
          (constants?.PILLAGE_LOOT_BASE ?? 200) +
          (constants?.PILLAGE_LOOT_PER_ERA ?? 100) * districtEra(state, ctx.rules, civ);
        const amount =
          districtTarget.target === 'building'
            ? pctOf(base, constants?.PILLAGE_BUILDING_PCT ?? 50)
            : base;
        loot[kind] = kind === 'gold' ? amount * (constants?.PILLAGE_GOLD_MULT ?? 2) : amount;
      }
    }
    const unit = state.units[id]!;
    const cheap = unit.promotions.includes('promo.depredation');
    unit.moves = Math.max(
      0,
      unit.moves - (cheap ? 4 : (ctx.rules.constants.UNIT?.PILLAGE_COST ?? 12)),
    );
    unit.pillagedTurn = state.meta.turn;
    unit.fortifyTurns = 0;
    const healed =
      unit.tile !== tile
        ? 0
        : healUnit(
            state,
            ctx,
            unit,
            districtTarget && district?.type === 'dist.entertainment_complex'
              ? (constants?.PILLAGE_HEAL_ENTERTAINMENT ?? 50)
              : (ctx.rules.constants.UNIT?.PILLAGE_HEAL ?? 25),
          );
    if (loot.gold > 0) addGold(state, ctx, civ, loot.gold, 'pillage');
    if (loot.faith > 0) addFaith(state, ctx, civ, loot.faith, 'pillage');
    for (const kind of ['culture', 'science'] as const)
      if (loot[kind] > 0)
        ctx.emit(
          {
            type: 'EffectGranted',
            target: { kind: 'civ', civ },
            effect: { kind, scope: 'civ', params: { amount: loot[kind] }, when: [] },
            source: { kind: 'system', id: 'pillage', civ, city: null },
          },
          { tiles: [], civs: [civ], global: false },
        );
    const owner = state.map.tiles[tile]!.owner!;
    ctx.observeWar?.(state, civ, owner, { kind: 'pillaged', loot });
    ctx.emit(
      {
        type: 'Pillaged',
        tile,
        target: districtTarget?.target ?? 'improvement',
        id: districtTarget?.id ?? improvement!,
        by: civ,
        unit: id,
        loot,
        healed,
      },
      {
        tiles: [unit.tile, ...(tile === unit.tile ? [] : [tile])],
        civs: [civ, owner],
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

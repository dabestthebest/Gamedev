import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameEvent, GameState } from '#rules/_generated/registry.ts';
import { activeBuildings } from '#rules/cities/specialists.ts';
import { hasRuleset } from '#rules/culture/effects.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { CommandHandler, ItemGate, RulesContext } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { peacefulPassage } from '#rules/movement/selectors.ts';
import { createCityReligion, majority, recomputeFollowers } from './followers.ts';
import { stateReligion } from './founding.ts';

const missionary = 'unit.missionary';
const refuse = (reason: string) => ({ ok: false as const, reason, params: {} });

export const gateMissionary: ItemGate = (state, ctx, id, item, mode) => {
  const { rules } = ctx;
  if (!hasRuleset(rules) || item.kind !== 'unit' || item.id !== missionary) return null;
  if (mode !== 'purchase') return refuse('ERR_CITY_NOT_BUILDABLE');
  const city = state.cities[id]!;
  if (!activeBuildings(state, rules, city).some(({ id }) => id === 'bld.shrine'))
    return refuse('ERR_REL_NO_SHRINE');
  if (!majority(state, id)) return refuse('ERR_REL_NO_MAJORITY');
  const cap = (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ: city.owner }) ?? []).reduce(
    (sum, { effect }) =>
      effect.kind === 'unitCap.flat' &&
      effect.scope === 'civ' &&
      effect.params.unit === missionary &&
      typeof effect.params.amount === 'number' &&
      effect.when.length === 0
        ? sum + effectAppliers['unitCap.flat'](effect.params.amount)
        : sum,
    rules.constants.REL!.MISSIONARY_CAP!,
  );
  const living = Object.values(state.units).filter(
    ({ type, owner }) => type === missionary && owner === city.owner,
  ).length;
  return living >= cap ? refuse('ERR_REL_MISSIONARY_CAP') : null;
};

export function recordMissionary(
  state: GameState,
  { city, unit, item }: Extract<GameEvent, { type: 'ItemPurchased' }>,
) {
  if (item.kind !== 'unit' || item.id !== missionary || unit === null) return;
  const religion = majority(state, city);
  if (religion) state.religion.missionaries[unit] = { religion, strength: 100 };
}

export const spreadReligion: CommandHandler<CommandOf<'SpreadReligion'>, Ruleset> = {
  validate(state, { unit, city }) {
    const source = state.units[unit]!;
    const carried = state.religion.missionaries[unit];
    if (source.type !== missionary || !carried || source.charges <= 0)
      return refuse('ERR_REL_NOT_MISSIONARY');
    if (source.moves <= 0) return refuse('ERR_REL_NO_MOVES');
    const target = state.cities[city]!;
    if (source.tile !== target.tile && !neighbours(state, source.tile).includes(target.tile))
      return refuse('ERR_REL_SPREAD_RANGE');
    if (
      (state.religion.cities[city]?.immuneUntil ?? 0) > state.meta.turn &&
      carried.religion !== stateReligion(state, target.owner)
    )
      return refuse('ERR_REL_CITY_IMMUNE');
    return { ok: true };
  },
  apply(state, { unit, city, civ }, ctx) {
    const source = state.units[unit]!;
    const { religion, strength } = state.religion.missionaries[unit]!;
    const { pressure } = createCityReligion(state, ctx, city);
    const rel = ctx.rules.constants.REL!;
    for (const key of Object.keys(pressure))
      if (key !== religion)
        pressure[key]! -= Math.floor((pressure[key]! * rel.MISSIONARY_REDUCE_PCT!) / 100);
    const amount = Math.floor((rel.MISSIONARY_SPREAD! * strength) / 100);
    pressure[religion] = (pressure[religion] ?? 0) + amount;
    recomputeFollowers(state, ctx, city, 'missionary', civ);
    const target = state.cities[city]!;
    ctx.emit(
      { type: 'ReligionSpread', unit, civ, city, religion, amount },
      {
        tiles: [source.tile, target.tile],
        civs: [civ, target.owner],
        global: false,
      },
    );
    source.charges--;
    source.moves = 0;
    if (source.charges === 0) removeUnit(state, ctx, source, 'consumed', null);
  },
  legal: (state, civ) =>
    Object.values(state.units)
      .filter((unit) => unit.owner === civ && unit.type === missionary && unit.moves > 0)
      .flatMap((unit) => {
        const adjacent = neighbours(state, unit.tile);
        return Object.values(state.cities)
          .filter(({ tile }) => unit.tile === tile || adjacent.includes(tile))
          .map(({ id }) => ({ type: 'SpreadReligion', civ, unit: unit.id, city: id }));
      }),
};

export function settleAttrition(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const unit of Object.values(state.units).sort((a, b) => a.id - b.id)) {
    const carried = state.religion.missionaries[unit.id];
    if (!carried) continue;
    const owner = state.map.tiles[unit.tile]!.owner;
    if (owner === null || owner === unit.owner || state.civs[owner]?.kind !== 'major') continue;
    if (peacefulPassage(state, owner, unit.owner)) continue;
    carried.strength -= ctx.rules.constants.REL!.MISSIONARY_ATTRITION_PCT!;
    if (carried.strength <= 0) removeUnit(state, ctx, unit, 'expired', null);
  }
}

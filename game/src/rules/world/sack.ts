import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import { setPopulation } from '#rules/cities/economy.ts';
import { cityMaxHp, setCityHp } from '#rules/combat/cityDefense.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import { civEraIndex } from './clearCamp.ts';

export function sackCity(
  state: GameState,
  { city: id, unit: attacker }: Extract<GameEvent, { type: 'SackTriggered' }>,
  ctx: RulesContext<Ruleset>,
) {
  const city = state.cities[id];
  const unit = state.units[attacker];
  if (!city || !unit) return;
  const { owner } = city;
  const constants = ctx.rules.constants.WORLD;
  const goldLost = Math.min(
    state.civs[owner]!.gold,
    10 *
      ((constants?.SACK_GOLD_BASE ?? 25) +
        (constants?.SACK_GOLD_PER_ERA ?? 10) * civEraIndex(state, ctx.rules, owner)),
  );
  if (goldLost > 0) addGold(state, ctx, owner, -goldLost, 'sack');
  const to = Math.max(1, city.population - (constants?.SACK_POP_LOSS ?? 1));
  const populationLost = city.population - to;
  if (populationLost > 0) setPopulation(state, ctx, city, to, 'sack');
  setCityHp(
    state,
    ctx,
    city,
    Math.floor((cityMaxHp(ctx.rules) * (constants?.SACK_HP_PCT ?? 50)) / 100),
  );
  removeUnit(state, ctx, unit, 'consumed', null);
  ctx.emit(
    { type: 'CitySacked', city: id, by: unit.owner, goldLost, populationLost },
    { tiles: [city.tile], civs: [unit.owner, owner], global: false },
  );
}

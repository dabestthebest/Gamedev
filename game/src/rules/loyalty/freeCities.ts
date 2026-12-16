import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { transferCity } from '#rules/engine/cities.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import { relocateIllegalUnits } from '#rules/movement/relocation.ts';
import { unitSlot } from '#rules/movement/stack.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { bestUnitKnownByHalf } from '#rules/tech/selectors.ts';
import { createUnit } from '#rules/units/placement.ts';
import { freeCityOffers } from './pressure.ts';

function spawnDefender(state: GameState, ctx: RulesContext<Ruleset>, city: City) {
  const id = createUnit(state, ctx, {
    owner: city.owner,
    tile: city.tile,
    type: bestUnitKnownByHalf(state, ctx.rules, 'melee') ?? 'unit.warrior',
    cause: 'spawned',
    homeCity: city.id,
    charges: 0,
    xpBonusPct: 0,
    movesBonus: 0,
  });
  if (id !== null) state.units[id]!.order = { kind: 'fortify' };
}

export function revolt(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  religionTipped: boolean,
) {
  const freeCities = state.civs.find(({ kind }) => kind === 'freeCities');
  if (!freeCities) return;
  const from = city.owner;
  ctx.observeRevolt?.(from, religionTipped);
  state.loyalty.revolted[city.id] = { turn: state.meta.turn, from };
  ctx.emit(
    { type: 'CityRevolted', city: city.id, from },
    { tiles: [city.tile], civs: [from], global: false },
  );
  transferCity(state, ctx, city, freeCities.id, 'revolted');
  relocateIllegalUnits(state, ctx, [from]);
  spawnDefender(state, ctx, city);
}

export function replaceDefenders(state: GameState, ctx: RulesContext<Ruleset>) {
  const interval = ctx.rules.constants.LOY!.FREE_CITY_RESPAWN_TURNS!;
  for (const city of Object.values(state.cities).sort((a, b) => a.id - b.id)) {
    if (state.civs[city.owner]?.kind !== 'freeCities') continue;
    const turn = state.loyalty.revolted[city.id]?.turn;
    if (turn === undefined) continue;
    const elapsed = state.meta.turn - turn;
    if (elapsed <= 0 || elapsed % interval !== 0) continue;
    if (
      !Object.values(state.units).some(
        (unit) =>
          unit.owner === city.owner &&
          unit.tile === city.tile &&
          unitSlot(ctx.rules, unit.type) === 'military',
      )
    )
      spawnDefender(state, ctx, city);
  }
}

function join(state: GameState, ctx: RulesContext<Ruleset>, city: City, to: CivId) {
  delete state.loyalty.joinOffers[city.id];
  for (const unit of Object.values(state.units).sort((a, b) => a.id - b.id))
    if (unit.owner === city.owner && unit.tile === city.tile)
      removeUnit(state, ctx, unit, 'disbanded', null);
  ctx.emit(
    { type: 'FreeCityJoined', city: city.id, to },
    { tiles: [city.tile], civs: [to], global: false },
  );
  transferCity(state, ctx, city, to, 'joined');
}

export function offerOrJoin(state: GameState, ctx: RulesContext<Ruleset>, city: City, to: CivId) {
  if (!state.civs[to]?.isHuman) {
    join(state, ctx, city, to);
    return;
  }
  state.loyalty.joinOffers[city.id] = to;
  ctx.emit({ type: 'FreeCityOffer', city: city.id, to }, { tiles: [], civs: [to], global: false });
}

export const answerFreeCity: CommandHandler<CommandOf<'AnswerFreeCity'>, Ruleset> = {
  validate(state, { city, civ }) {
    return state.loyalty.joinOffers[city] === civ
      ? { ok: true }
      : { ok: false, reason: 'ERR_LOY_NO_OFFER', params: {} };
  },
  apply(state, { city, civ, accept }, ctx) {
    if (accept) {
      join(state, ctx, state.cities[city]!, civ);
      return;
    }
    delete state.loyalty.joinOffers[city];
    state.loyalty.barred[city] = [...new Set([...(state.loyalty.barred[city] ?? []), civ])].sort(
      (a, b) => a - b,
    );
    state.loyalty.cities[city]!.value = ctx.rules.constants.LOY!.LOYALTY_START_FREE_CITY!;
    ctx.emit(
      { type: 'FreeCityRejected', city, by: civ },
      { tiles: [], civs: [civ], global: false },
    );
  },
  legal(state, civ) {
    return freeCityOffers(state, civ).flatMap((city) =>
      [true, false].map((accept) => ({ type: 'AnswerFreeCity', city, civ, accept })),
    );
  },
};

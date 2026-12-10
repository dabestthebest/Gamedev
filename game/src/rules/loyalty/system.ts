import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent } from '#rules/_generated/registry.ts';
import type { EngineSystem, Reaction } from '#rules/engine/types.ts';
import { tickLoyalty } from './change.ts';
import { loyaltyEffects } from './effects.ts';
import { cityDistance } from './pressure.ts';

const transferred: Reaction<Extract<GameEvent, { type: 'CityTransferred' }>, Ruleset> = (
  state,
  { city, from, to, how },
  ctx,
) => {
  const loy = ctx.rules.constants.LOY!;
  const slice = state.loyalty;
  if (state.civs[from]?.kind === 'freeCities') {
    delete slice.joinOffers[city];
    delete slice.barred[city];
  }
  const seat = state.civs[to];
  if (seat?.kind !== 'freeCities' && !(seat?.alive && seat.kind === 'major')) {
    delete slice.cities[city];
    return;
  }
  const returned = how === 'returned' || (how === 'ceded' && state.cities[city]!.founder === to);
  const revolt = slice.revolted[city];
  const recent =
    revolt?.from === to && state.meta.turn - revolt.turn < loy.LOYALTY_REVOLT_MEMORY_TURNS!;
  const key =
    seat.kind === 'freeCities'
      ? 'FREE_CITY'
      : returned
        ? recent
          ? 'CAPTURED'
          : 'RETURNED'
        : how.toUpperCase();
  slice.cities[city] = { value: loy[`LOYALTY_START_${key}`]!, lastDelta: 0 };
};

export default {
  id: 'loyalty',
  order: 170,
  commands: {},
  deferredCommands: ['AnswerFreeCity'],
  reactions: {
    CityFounded(state, { city, civ }, ctx) {
      if (state.civs[civ]?.kind === 'major' && state.civs[civ]?.alive)
        state.loyalty.cities[city] = {
          value: ctx.rules.constants.LOY!.LOYALTY_START_FOUNDED!,
          lastDelta: 0,
        };
    },
    CityTransferred: transferred,
    CityRemoved(state, { city }) {
      delete state.loyalty.cities[city];
      delete state.loyalty.joinOffers[city];
      delete state.loyalty.barred[city];
      delete state.loyalty.revolted[city];
    },
    EffectGranted(state, { target, effect }, ctx) {
      const { kind, target: amount, other } = effect.params;
      if (
        effect.kind !== 'grant' ||
        kind !== 'loyalty' ||
        target.kind !== 'city' ||
        typeof amount !== 'number' ||
        typeof other !== 'number'
      )
        return;
      const origin = state.cities[target.city];
      if (!origin) return;
      const max = ctx.rules.constants.LOY!.LOYALTY_MAX!;
      const range = ctx.rules.constants.GP!.GP_LOYALTY_RANGE!;
      for (const city of Object.values(state.cities).sort((a, b) => a.id - b.id)) {
        const record = state.loyalty.cities[city.id];
        if (!record || city.owner !== origin.owner) continue;
        if (city.id === origin.id) record.value = Math.min(max, record.value + 10 * amount);
        else if (cityDistance(state, origin.tile, city.tile) <= range)
          record.value = Math.min(max, record.value + 10 * other);
      }
    },
  },
  roundSteps: { loyalty: tickLoyalty },
  settle: null,
  blockers: null,
  init: null,
  effectProviders: [loyaltyEffects],
  itemGates: [],
  invariants: [],
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: ['AnswerFreeCity'];
  roundSteps: object;
  blockers: null;
  init: null;
  effectProviders: [typeof loyaltyEffects];
  itemGates: [];
};

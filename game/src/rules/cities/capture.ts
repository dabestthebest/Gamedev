import { pctOf } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { Command, CommandOf, GameEvent, GameState } from '#rules/_generated/registry.ts';
import { appendBuilding, removePalace } from '#rules/districts/buildings.ts';
import { removeCity, transferCity } from '#rules/engine/cities.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { atWar } from '#rules/movement/zoc.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { CaptureChoice, City } from '#rules/state/types.ts';
import { removeImprovement } from '#rules/tiles/sites.ts';
import { requestClaimRelocation } from './borders.ts';
import { setPopulation } from './economy.ts';

const pair = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`];

function optionsFor(
  state: Readonly<GameState>,
  city: City,
  captor: CivId,
  from: CivId,
  prev: City['acquired'],
): CaptureChoice['options'] {
  const options: CaptureChoice['options'] = ['keep'];
  if (city.founder === captor || state.civs[captor]?.kind !== 'major') return options;
  const founder = state.civs[city.founder];
  const war = pair(state, captor, from)?.war;
  const protectedByWar =
    war &&
    prev.turn >= war.since &&
    prev.from !== null &&
    (prev.from === captor || Boolean(pair(state, prev.from, captor)?.alliance));
  if (
    !state.civs.some((civ) => civ.kind === 'major' && civ.originalCapital === city.id) &&
    founder?.kind !== 'cityState' &&
    !Object.values(state.religion.religions).some(({ holyCity }) => holyCity === city.id) &&
    !Object.values(state.wonders.built).some(({ city: id }) => id === city.id) &&
    !protectedByWar
  )
    options.push('raze');
  if (
    city.founder !== from &&
    (founder?.kind === 'cityState' ||
      (founder?.kind === 'major' && founder.alive && !atWar(state, captor, founder.id)))
  )
    options.push('liberate');
  return options;
}

export function captureOptions(state: Readonly<GameState>, city: City, captor: CivId) {
  return optionsFor(state, city, captor, city.owner, city.acquired);
}

function moveCapital(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: GameState['civs'][number],
  city: City | undefined,
) {
  const from = civ.capital;
  if (from !== null) removePalace(state, state.cities[from]!);
  civ.capital = city?.id ?? null;
  if (!city) return;
  appendBuilding(state, ctx, city, 'bld.palace');
  ctx.emit(
    { type: 'CapitalMoved', civ: civ.id, from, to: city.id },
    { tiles: [city.tile], civs: [civ.id], global: false },
  );
}

const territory = (state: Readonly<GameState>, city: City) =>
  state.map.tiles.flatMap((tile, i) => (tile.city === city.id ? [i] : []));

export function cityTransferred(
  state: GameState,
  { city: id, from, to, how }: Extract<GameEvent, { type: 'CityTransferred' }>,
  ctx: RulesContext<Ruleset>,
) {
  const city = state.cities[id]!;
  const prev = city.acquired;
  const capture = how === 'captured' || how === 'returned';
  if (capture) {
    city.food = 0;
    const constants = ctx.rules.constants.CITY;
    setPopulation(
      state,
      ctx,
      city,
      Math.max(
        constants?.CAPTURE_POP_MIN ?? 1,
        pctOf(city.population, constants?.CAPTURE_POP_KEEP_PERCENT ?? 75),
      ),
      'capture',
    );
  }
  city.acquired = { how, turn: state.meta.turn, from };
  city.queue = [];
  city.repeat = false;
  city.progress = {};
  city.overflow = 0;
  city.locked = [];
  city.specialistLocks = [];
  city.specialists = {};
  city.focus = 'balanced';
  city.captureChoice = null;

  const former = state.civs[from];
  if (former?.kind === 'major' && former.capital === id) {
    const next = Object.values(state.cities)
      .filter(({ owner }) => owner === from)
      .sort(
        (a, b) => b.population - a.population || a.foundedTurn - b.foundedTurn || a.id - b.id,
      )[0];
    moveCapital(state, ctx, former, next);
  }
  const current = state.civs[to];
  if (current?.kind === 'major' && current.originalCapital === id && current.capital !== id)
    moveCapital(state, ctx, current, city);
  if (capture) {
    const options = optionsFor(state, city, to, from, prev);
    if (options.length > 1) {
      city.captureChoice = { captor: to, from, options };
      ctx.emit(
        { type: 'CaptureChoiceRequired', city: id, civ: to, options },
        { tiles: [city.tile], civs: [to], global: false },
      );
    }
  }
  requestClaimRelocation(state, ctx, new Set(territory(state, city)));
}

export const resolveCapture: CommandHandler<CommandOf<'ResolveCapture'>, Ruleset> = {
  validate(state, { city, civ, choice }) {
    const pending = state.cities[city]?.captureChoice;
    return pending?.captor === civ && pending.options.includes(choice)
      ? { ok: true }
      : { ok: false, reason: 'ERR_CITY_CAPTURE_OPTION', params: {} };
  },
  apply(state, { city: id, civ, choice }, ctx) {
    const city = state.cities[id]!;
    city.captureChoice = null;
    if (choice === 'keep') return;
    if (choice === 'liberate') {
      transferCity(state, ctx, city, city.founder, 'liberated');
      return;
    }
    const tiles = territory(state, city);
    ctx.emit(
      { type: 'CityRazed', city: id, civ, tile: city.tile },
      { tiles: [city.tile], civs: [civ], global: false },
    );
    for (const tile of tiles) {
      const fields = removeImprovement(state, tile);
      const record = state.map.tiles[tile]!;
      record.city = record.owner = null;
      ctx.emit(
        { type: 'TileChanged', tile, fields: ['owner', ...fields] },
        { tiles: [tile], civs: [civ], global: false },
      );
    }
    removeCity(state, ctx, city);
    requestClaimRelocation(state, ctx, new Set(tiles));
  },
  legal(state, civ) {
    return Object.values(state.cities).flatMap(({ id, captureChoice }) =>
      captureChoice?.captor === civ
        ? captureChoice.options.map((choice) => ({ type: 'ResolveCapture', city: id, civ, choice }))
        : [],
    );
  },
};

export function requiresCaptureResolution<C extends Command>(handler: CommandHandler<C, Ruleset>) {
  return {
    ...handler,
    validate(state, cmd, ctx) {
      const tileCity = cmd.type === 'SwapTile' ? state.map.tiles[cmd.tile]?.city : null;
      const city = 'city' in cmd ? cmd.city : 'toCity' in cmd ? cmd.toCity : null;
      if (
        (city != null && state.cities[city]?.captureChoice) ||
        (tileCity != null && state.cities[tileCity]?.captureChoice)
      )
        return { ok: false, reason: 'ERR_CITY_CAPTURE_PENDING', params: {} };
      return handler.validate(state, cmd, ctx);
    },
  } satisfies CommandHandler<C, Ruleset>;
}

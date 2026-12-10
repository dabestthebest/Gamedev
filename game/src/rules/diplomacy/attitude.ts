import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { foundedReligion, stateReligion } from '#rules/religion/founding.ts';
import type { AttitudeModifierId, CivId } from '#rules/state/ids.ts';
import { updateAlliances } from './alliances.ts';
import { expireDeals } from './delivery.ts';
import { decayGrievances } from './grievances.ts';
import { expirePromises } from './promises.ts';
import { atWar, attitude, grantsPassage, isMet, pairOf, viewOf } from './selectors.ts';
import { updateTreaties } from './treaties.ts';

export function conversionAttitude(
  state: GameState,
  { city, from, to, cause, by }: Extract<GameEvent, { type: 'CityConverted' }>,
  ctx: RulesContext<Ruleset>,
) {
  const victim = state.cities[city]?.owner;
  if (
    cause !== 'missionary' ||
    by === null ||
    to === null ||
    victim === undefined ||
    victim === by ||
    state.civs[by]?.kind !== 'major' ||
    state.civs[victim]?.kind !== 'major'
  )
    return;
  const founder = foundedReligion(state, victim);
  const previous =
    founder?.id ?? (state.civs[victim]?.capital === city ? from : stateReligion(state, victim));
  if (previous === to) return;
  applyAttitudeModifier(
    state,
    ctx,
    victim,
    by,
    founder?.holyCity === city
      ? 'attitude.converted_our_holy_city'
      : 'attitude.converted_our_cities',
  );
}

export function applyAttitudeModifier(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  to: CivId,
  key: AttitudeModifierId,
  amount?: number,
) {
  const view = viewOf(state, from, to);
  const def = ctx.rules.attitudeModifiers?.[key];
  if (!view || !def || def.kind !== 'event' || !isMet(state, from, to)) return;
  const previous = view.modifiers.find((entry) => entry.key === key);
  const personality = ctx.rules.records[state.civs[from]?.leader ?? '']?.aiPersonality as
    { loyalty?: number } | undefined;
  let value = amount ?? Number(def.value ?? 0);
  if (key === 'attitude.betrayed_us')
    value = Math.floor((value * (personality?.loyalty ?? 100)) / 100);
  if (def.stack === 'add') value += previous?.value ?? 0;
  if (def.stack !== 'instance' && typeof def.cap === 'number')
    value = Math.sign(value) * Math.min(Math.abs(value), Math.abs(def.cap));
  if (def.stack !== 'instance')
    view.modifiers = view.modifiers.filter((entry) => entry.key !== key);
  const since = state.meta.turn;
  view.modifiers.push({
    key,
    value,
    since,
    decayPerTurn: Number(def.decayPerTurn),
    expires: typeof def.expiryTurns === 'number' ? since + def.expiryTurns : null,
  });
  if (!state.civs[from]?.isHuman)
    ctx.emit(
      { type: 'AttitudeModifierApplied', from, to, key, value },
      { civs: [from], tiles: [], global: false },
    );
}

export function settledNear(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  tile: TileIndex,
) {
  const coordinates = (at: TileIndex) => toAxial(tileOffset(at, state.map.width));
  const site = coordinates(tile);
  for (const viewer of state.civs) {
    if (viewer.kind !== 'major' || !viewer.alive || viewer.id === civ) continue;
    if (
      Object.values(state.cities).some(
        ({ owner, tile: at }) =>
          owner === viewer.id &&
          hexDistance(site, coordinates(at)) <= ctx.rules.constants.DIP!.SETTLE_NEAR_RANGE!,
      )
    )
      applyAttitudeModifier(state, ctx, viewer.id, civ, 'attitude.settled_near');
  }
}

export function updateAttitude(state: GameState, ctx: RulesContext<Ruleset>) {
  const majors = state.civs.filter(({ kind, alive }) => kind === 'major' && alive);
  const turn = state.meta.turn;
  const historyTurns = ctx.rules.constants.DIP!.ATTITUDE_HISTORY_TURNS!;
  for (const from of majors)
    for (const to of majors) {
      const view = viewOf(state, from.id, to.id);
      if (!view) continue;
      for (const entry of view.modifiers) {
        const hold = Number(ctx.rules.attitudeModifiers?.[entry.key]?.holdTurns ?? 0);
        if (turn >= entry.since + hold)
          entry.value =
            Math.sign(entry.value) * Math.max(0, Math.abs(entry.value) - entry.decayPerTurn);
      }
      view.modifiers = view.modifiers.filter(
        ({ value, expires }) => value !== 0 && (expires === null || expires > turn + 1),
      );
    }
  decayGrievances(state, ctx.rules);
  updateTreaties(state, ctx);
  for (const pair of Object.values(state.diplomacy.pairs))
    if (pair.peaceTreatyUntil !== null && pair.peaceTreatyUntil <= turn + 1)
      pair.peaceTreatyUntil = null;
  expireDeals(state, ctx);
  const dip = ctx.rules.constants.DIP!;
  for (const from of majors)
    for (const to of majors) {
      const view = viewOf(state, from.id, to.id);
      if (!view) continue;
      if (view.denounced !== null && view.denounced + dip.DENOUNCE_TURNS! <= turn + 1)
        view.denounced = null;
      expirePromises(state, ctx, from.id, to.id);
      if (view.untrustworthyUntil !== null && view.untrustworthyUntil <= turn + 1)
        view.untrustworthyUntil = null;
      for (const [key, until] of Object.entries(view.cooldowns))
        if (until <= turn + 1) delete view.cooldowns[key];
    }
  updateAlliances(state, ctx);
  const position = (tile: TileIndex) => toAxial(tileOffset(tile, state.map.width));
  const territories = new Map(majors.map(({ id }) => [id, [] as ReturnType<typeof position>[]]));
  state.map.tiles.forEach(({ owner }, tile) => {
    if (owner !== null) territories.get(owner)?.push(position(tile));
  });
  const military = Object.values(state.units).filter(({ type }) => {
    const unitClass = ctx.rules.records[type]?.class;
    return typeof unitClass === 'string' && ctx.rules.records[unitClass]?.military === true;
  });
  for (const from of majors)
    for (const to of majors) {
      const view = viewOf(state, from.id, to.id);
      if (!view) continue;
      const peaceful = pairOf(state, from.id, to.id)?.status === 'peace';
      const count =
        peaceful && !grantsPassage(state, from.id, to.id)
          ? military.filter(({ tile, owner }) => {
              const district = state.districts.byTile[tile];
              return (
                owner === to.id &&
                state.map.tiles[tile]?.owner !== from.id &&
                !(
                  district &&
                  (district.type === 'dist.city_center' || district.type === 'dist.encampment') &&
                  state.cities[district.city]?.owner === owner
                ) &&
                !Object.values(state.cities).some(
                  (city) => city.tile === tile && city.owner === owner,
                ) &&
                territories
                  .get(from.id)!
                  .some((owned) => hexDistance(owned, position(tile)) <= dip.TROOPS_BORDER_RANGE!)
              );
            }).length
          : 0;
      view.troopsOnBorder = count >= dip.TROOPS_BORDER_UNITS! ? view.troopsOnBorder + 1 : 0;
      if (
        !from.isHuman &&
        state.ai[from.id]?.plannedWar?.target === to.id &&
        peaceful &&
        !atWar(state, from.id, to.id)
      ) {
        if (view.massingWarned === null) {
          view.massingWarned = turn;
          ctx.emit(
            { type: 'TroopsMassing', by: from.id, target: to.id },
            { tiles: [], civs: [from.id, to.id], global: false },
          );
        }
      } else view.massingWarned = null;
      view.attitudeHistory.push(attitude(state, ctx.rules, from.id, to.id)?.total ?? 0);
      if (view.attitudeHistory.length > historyTurns)
        view.attitudeHistory.splice(0, view.attitudeHistory.length - historyTurns);
    }
}

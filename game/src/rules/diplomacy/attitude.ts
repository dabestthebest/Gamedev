import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { AttitudeModifierId, CivId } from '#rules/state/ids.ts';
import { decayGrievances } from './grievances.ts';
import { attitude, isMet, viewOf } from './selectors.ts';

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
  for (const from of majors)
    for (const to of majors) {
      const view = viewOf(state, from.id, to.id);
      if (!view) continue;
      for (const [key, until] of Object.entries(view.cooldowns))
        if (until <= turn + 1) delete view.cooldowns[key];
      view.attitudeHistory.push(attitude(state, ctx.rules, from.id, to.id)?.total ?? 0);
      if (view.attitudeHistory.length > historyTurns)
        view.attitudeHistory.splice(0, view.attitudeHistory.length - historyTurns);
    }
}

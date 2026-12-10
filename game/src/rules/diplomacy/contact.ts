import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, PairKey } from '#rules/state/ids.ts';
import type { Pair, View } from './slice.ts';

export const pairKey = (a: CivId, b: CivId): PairKey => (a < b ? `${a}:${b}` : `${b}:${a}`);

export const addPair = (state: GameState, key: PairKey): Pair =>
  (state.diplomacy.pairs[key] ??= {
    met: null,
    status: 'peace',
    war: null,
    peaceTreatyUntil: null,
    lastPeaceTurn: null,
    friendship: null,
    defensivePact: null,
    alliance: null,
    treatyEndedTurn: null,
    treatyEndedBy: null,
  });

const newView = (): View => ({
  modifiers: [],
  grievances: 0,
  grievanceParts: { war: 0, capture: 0, shared: 0, other: 0, decay: 0 },
  captured: {},
  denounced: null,
  openBorders: false,
  promises: [],
  untrustworthyUntil: null,
  cooldowns: {},
  troopsOnBorder: 0,
  massingWarned: null,
  attitudeHistory: [],
});

export function settleContact(state: GameState, ctx: RulesContext<Ruleset>) {
  const majors = state.civs.filter(({ kind }) => kind === 'major').sort((a, b) => a.id - b.id);
  const seats = state.civs
    .filter(({ kind }) => kind === 'major' || kind === 'cityState')
    .sort((a, b) => a.id - b.id);
  for (const { id } of majors) {
    for (const other of majors)
      if (other.id !== id) state.diplomacy.views[`${id}>${other.id}`] ??= newView();
  }
  const unmet = seats.flatMap((a, index) =>
    seats.slice(index + 1).flatMap((b) => {
      if (a.kind !== 'major' && b.kind !== 'major') return [];
      const pair = addPair(state, pairKey(a.id, b.id));
      return pair.met === null && a.kind === 'major' && b.kind === 'major' && a.alive && b.alive
        ? [{ a: a.id, b: b.id, pair }]
        : [];
    }),
  );
  if (!unmet.length) return;
  const presence = new Map(majors.map(({ id }) => [id, new Set<number>()]));
  state.map.tiles.forEach(({ owner }, tile) => {
    if (owner !== null) presence.get(owner)?.add(tile);
  });
  for (const { owner, tile } of Object.values(state.units)) presence.get(owner)?.add(tile);
  for (const { owner, tile } of Object.values(state.cities)) presence.get(owner)?.add(tile);
  const sees = (observer: CivId, target: CivId) => {
    const visible = ctx.cache.visible.get(observer);
    if (!visible) return false;
    for (const tile of presence.get(target) ?? []) if (visible.has(tile)) return true;
    return false;
  };
  for (const { a, b, pair } of unmet) {
    if (!sees(a, b) && !sees(b, a)) continue;
    pair.met = state.meta.turn;
    ctx.emit({ type: 'CivsMet', a, b }, { civs: [a, b], tiles: [], global: false });
  }
}

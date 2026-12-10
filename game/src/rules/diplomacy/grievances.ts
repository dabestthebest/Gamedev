import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { allied, friends, grievanceDecay, isMet, pairOf, viewOf } from './selectors.ts';
import type { View } from './slice.ts';

type Part = keyof View['grievanceParts'];

export function changeGrievances(
  state: GameState,
  victim: CivId,
  actor: CivId,
  part: Part,
  amount: number,
) {
  const view = viewOf(state, victim, actor);
  if (!view) return;
  const next = Math.max(0, view.grievances + amount);
  view.grievanceParts[part] += next - view.grievances;
  view.grievances = next;
  if (next === 0) {
    view.grievanceParts = { war: 0, capture: 0, shared: 0, other: 0, decay: 0 };
  }
}

function share(state: GameState, rules: Ruleset, victim: CivId, actor: CivId, amount: number) {
  const dip = rules.constants.DIP!;
  for (const { id, kind, alive } of state.civs) {
    if (kind !== 'major' || !alive || id === victim || id === actor) continue;
    const pct = allied(state, id, victim)
      ? dip.G_SHARE_ALLY_PCT!
      : friends(state, id, victim)
        ? dip.G_SHARE_FRIEND_PCT!
        : 0;
    if (pct) changeGrievances(state, id, actor, 'shared', 10 * Math.floor((amount * pct) / 1000));
  }
}

export function warGrievances(
  state: GameState,
  { aggressor, target, casusBelli }: Extract<GameEvent, { type: 'WarDeclared' }>,
  { rules }: RulesContext<Ruleset>,
) {
  const warView = viewOf(state, target, aggressor);
  const constant = rules.casusBelli?.[casusBelli]?.declarationGrievance;
  if (!warView || typeof constant !== 'string') return;
  const dip = rules.constants.DIP!;
  const lastPeace = pairOf(state, target, aggressor)?.lastPeaceTurn;
  const repeats = lastPeace != null && state.meta.turn - lastPeace < dip.REPEAT_WAR_WINDOW!;
  const base = dip[constant]!;
  const amount = repeats ? 10 * Math.floor((base * dip.REPEAT_WAR_PCT!) / 1000) : base;
  changeGrievances(state, target, aggressor, 'war', amount);
  share(state, rules, target, aggressor, amount);
}

export function captureGrievances(
  state: GameState,
  { city, from, to, how, originalCapital }: Extract<GameEvent, { type: 'CityTransferred' }>,
  { rules }: RulesContext<Ruleset>,
) {
  for (const { id } of state.civs) {
    const previous = viewOf(state, id, from)?.captured;
    if (!previous || previous[city] === undefined) continue;
    if (id === to) changeGrievances(state, id, from, 'capture', -previous[city]!);
    delete previous[city];
  }
  const view = viewOf(state, from, to);
  const captured = state.cities[city];
  if (how !== 'captured' || !view || !captured) return;
  const dip = rules.constants.DIP!;
  const remaining = Object.values(state.cities).reduce(
    (total, other) => total + (other.owner === from ? other.population : 0),
    0,
  );
  const war = pairOf(state, from, to)?.war;
  const base = dip.G_CAPTURE_BASE! + (originalCapital ? dip.G_CAPTURE_CAPITAL! : 0);
  const points =
    base / 10 +
    Math.round(
      (dip.G_CAPTURE_POP_SHARE! * captured.population) / (10 * (captured.population + remaining)),
    );
  const justified =
    war?.aggressor !== to || rules.casusBelli?.[war.casusBelli]?.halvesCapture === true;
  const amount =
    10 * (justified ? Math.floor((points * dip.G_JUSTIFIED_CAPTURE_PCT!) / 100) : points);
  changeGrievances(state, from, to, 'capture', amount);
  view.captured[city] = amount;
  share(state, rules, from, to, amount);
}

export function razeGrievances(
  state: GameState,
  { city, civ }: Extract<GameEvent, { type: 'CityRazed' }>,
  { rules }: RulesContext<Ruleset>,
) {
  for (const { id } of state.civs) {
    const captured = viewOf(state, id, civ)?.captured;
    if (!captured || captured[city] === undefined) continue;
    const amount = (rules.constants.DIP!.G_RAZE_MULT! - 1) * captured[city]!;
    delete captured[city];
    changeGrievances(state, id, civ, 'capture', amount);
    share(state, rules, id, civ, amount);
  }
}

export function cityStateGrievances(
  state: GameState,
  { from, to, how }: Extract<GameEvent, { type: 'CityTransferred' }>,
  { rules }: RulesContext<Ruleset>,
) {
  const dip = rules.constants.DIP!;
  const cityState = state.civs[from]?.kind === 'cityState';
  const liberated = how === 'liberated';
  if (!liberated && (!cityState || how !== 'captured')) return;
  for (const { id, alive, kind } of state.civs) {
    if (!alive || kind !== 'major') continue;
    if (liberated && id !== from)
      changeGrievances(state, id, from, 'other', -dip.G_LIBERATION_ALL!);
    else if (!liberated && id !== to && isMet(state, id, from))
      changeGrievances(state, id, to, 'other', dip.G_CS_CONQUERED!);
  }
}

export function eliminationGrievances(
  state: GameState,
  { by }: Extract<GameEvent, { type: 'CivEliminated' }>,
  { rules }: RulesContext<Ruleset>,
) {
  if (by === null || state.civs[by]?.kind !== 'major') return;
  for (const { id, kind, alive } of state.civs) {
    if (id !== by && kind === 'major' && alive)
      changeGrievances(state, id, by, 'other', rules.constants.DIP!.G_LAST_CITY!);
  }
}

export function decayGrievances(state: GameState, rules: Ruleset) {
  const majors = state.civs.filter(({ kind, alive }) => kind === 'major' && alive);
  for (const victim of majors)
    for (const { id } of majors) {
      const { amount } = grievanceDecay(state, rules, victim.id, id);
      if (amount) changeGrievances(state, victim.id, id, 'decay', -amount);
    }
}

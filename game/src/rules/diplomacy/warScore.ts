import { roundHalfUp } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { pairOf } from './selectors.ts';

export function warScore(state: Readonly<GameState>, rules: Ruleset, civ: CivId, other: CivId) {
  const war = pairOf(state, civ, other)?.war;
  if (!war) return 0;
  const a = war.points[civ] ?? 0;
  const b = war.points[other] ?? 0;
  const era = Number(rules.records[state.eras.world]?.eraIndex ?? 0);
  return (
    Math.sign(a - b) *
    roundHalfUp(
      100 * Math.abs(a - b),
      Math.max(a + b, rules.constants.DIP!.WS_FLOOR_PER_ERA! * (era + 1)),
    )
  );
}

export function warTier(score: number, cities: number) {
  if (score >= 80 && cities >= 2) return 'capitulation';
  if (score >= 60 && cities >= 1) return 'cession';
  if (score >= 40) return 'reparations';
  if (score >= 20) return 'tribute';
  return 'white';
}

type Evidence = Extract<
  GameEvent,
  { type: 'CombatResolved' | 'UnitRemoved' | 'UnitCaptured' | 'CityTransferred' | 'Pillaged' }
>;

export function recordWarEvidence(
  state: GameState,
  event: Evidence,
  { rules }: RulesContext<Ruleset>,
) {
  const dip = rules.constants.DIP!;
  if (event.type === 'CombatResolved') {
    const war = pairOf(state, event.attacker.civ, event.defender.civ)?.war;
    if (war) war.lastCombatTurn = event.turn;
    return;
  }
  if (event.type === 'CityTransferred') {
    const war = pairOf(state, event.from, event.to)?.war;
    if (!war) return;
    war.lastCityChangeTurn = event.turn;
    if (event.how !== 'captured' && event.how !== 'returned') return;
    const population = state.cities[event.city]?.population ?? 0;
    war.cities[event.to] = (war.cities[event.to] ?? 0) + 1;
    war.points[event.to] =
      (war.points[event.to] ?? 0) +
      dip.WS_CITY_BASE! +
      dip.WS_CITY_POP! * population +
      (event.originalCapital ? dip.WS_CITY_CAPITAL! : 0);
    return;
  }
  if (event.type === 'Pillaged') {
    const owner = state.map.tiles[event.tile]?.owner;
    const war = owner == null ? null : pairOf(state, owner, event.by)?.war;
    if (war) war.points[event.by] = (war.points[event.by] ?? 0) + dip.WS_PILLAGE!;
    return;
  }
  if (
    event.type === 'UnitRemoved' &&
    (event.by === null || (event.cause !== 'killed' && event.cause !== 'plundered'))
  )
    return;
  const by = event.type === 'UnitCaptured' ? event.to : event.by!;
  const owner = event.type === 'UnitCaptured' ? event.from : event.owner;
  const war = pairOf(state, owner, by)?.war;
  if (!war) return;
  const type = event.type === 'UnitCaptured' ? state.units[event.unit]?.type : event.unitType;
  const cost = type ? Number(rules.records[type]?.cost ?? 0) : 0;
  war.lastKillTurn = event.turn;
  war.points[by] = (war.points[by] ?? 0) + Math.floor(cost / (10 * dip.WS_UNIT_DIVISOR!));
}

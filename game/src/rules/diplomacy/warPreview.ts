import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameEvent, GameState } from '#rules/_generated/registry.ts';
import { dealClosure } from './delivery.ts';
import { promiseBreaks } from './promisePreview.ts';
import { atWar, attitude, isMet, pact, pairOf, viewOf } from './selectors.ts';
import { warGate } from './war.ts';

export function describeDeclaration(
  before: Readonly<GameState>,
  after: Readonly<GameState>,
  rules: Ruleset,
  command: CommandOf<'DeclareWar'>,
  events: readonly GameEvent[],
) {
  const { civ, target } = command;
  const known = before.civs.filter(
    ({ id, alive, kind }) =>
      alive && (kind === 'major' || kind === 'cityState') && isMet(before, civ, id),
  );
  const declaration = events.find(
    (event) => event.type === 'WarDeclared' && event.aggressor === civ && event.target === target,
  );
  if (declaration?.type !== 'WarDeclared') return null;
  const lastPeace = pairOf(before, civ, target)?.lastPeaceTurn;
  const repeat =
    lastPeace != null && before.meta.turn - lastPeace < rules.constants.DIP!.REPEAT_WAR_WINDOW!;
  const gold = before.civs.map((seat) => seat.gold);
  const deals = events.flatMap((event) => {
    if (event.type !== 'DealEnded' || event.cause !== 'war') return [];
    const deal = before.diplomacy.deals[event.deal];
    if (!deal) return [];
    const cityState = [deal.a, deal.b].find((id) => before.civs[id]?.kind === 'cityState');
    const direct = [deal.a, deal.b].includes(civ) && [deal.a, deal.b].includes(target);
    const breaker = direct ? civ : (cityState ?? civ);
    const { other, refund, brokeDeal } = dealClosure(
      deal,
      before.meta.turn,
      rules.constants.DIP!.DEAL_TURNS!,
      'war',
      breaker,
      gold[breaker]!,
    );
    gold[breaker]! -= refund;
    gold[other]! += refund;
    const partner = breaker === civ ? other : breaker;
    return [deal.a, deal.b].includes(civ) && isMet(before, civ, partner)
      ? [{ id: event.deal, other: partner, refund: breaker === civ ? refund : -refund, brokeDeal }]
      : [];
  });
  return {
    casusBelli: declaration.casusBelli,
    repeat,
    promises: promiseBreaks(before, rules, command),
    consequences: known.map(({ id }) => {
      const prior = viewOf(before, id, civ);
      const next = viewOf(after, id, civ);
      return {
        civ: id,
        grievances: (next?.grievances ?? 0) - (prior?.grievances ?? 0),
        attitude:
          (attitude(after, rules, id, civ)?.total ?? 0) -
          (attitude(before, rules, id, civ)?.total ?? 0),
      };
    }),
    expelled: events.flatMap((event) =>
      event.type === 'UnitMoved' && event.cause === 'expelled' && event.owner === civ
        ? [event.unit]
        : [],
    ),
    deals,
    untrustworthy: known.flatMap(({ id }) => {
      const until = viewOf(after, id, civ)?.untrustworthyUntil;
      return until != null && until !== viewOf(before, id, civ)?.untrustworthyUntil
        ? [{ civ: id, until }]
        : [];
    }),
    participants: known
      .filter(({ id }) => id !== target)
      .map(({ id, kind }) => {
        const sides = ([target, civ] as const)
          .filter((enemy) => !atWar(before, id, enemy) && atWar(after, id, enemy))
          .map((enemy) => (enemy === civ ? ('target' as const) : ('declarer' as const)));
        const staysOut =
          kind === 'major'
            ? pact(before, id, target)
              ? warGate(before, id, civ)
              : 'noDefensivePact'
            : 'noCityStateObligation';
        return { civ: id, sides, staysOut: sides.length ? null : staysOut };
      }),
  };
}

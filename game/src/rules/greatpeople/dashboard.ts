import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { cityGreatPersonPoints, civGreatPersonBonuses } from '#rules/cities/gpp.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, GreatPersonId } from '#rules/state/ids.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import {
  classes,
  greatPersonCostDetails,
  pointsBecomeFaith,
  pointsFaithAmount,
  prophet,
} from './offers.ts';
import { available, major, patronagePriceDetails, points } from './recruitment.ts';
import { canStillGetProphet } from './selectors.ts';

export function greatPeopleDashboard(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  met: (id: CivId) => boolean,
) {
  const { rules } = ctx;
  const rivals = state.civs.filter(({ id }) => id !== civ && major(state, id) && met(id));
  const cities = Object.values(state.cities)
    .filter(({ owner }) => owner === civ)
    .map((city) => ({ id: city.id, classes: cityGreatPersonPoints(state, ctx, city) }));
  const bonuses = civGreatPersonBonuses(
    ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? [],
  );
  const auto = new Set(available(state, rules, civ));
  const rows = classes(rules).map((cls) => {
    const banked = points(state, civ, cls);
    const cityPoints = cities.flatMap(({ id, classes: byClass }) => {
      const breakdown = byClass[cls];
      return breakdown ? [{ city: id, breakdown }] : [];
    });
    const civPoints = bonuses.filter((bonus) => bonus.cls === cls);
    const perTurn =
      cityPoints.reduce((sum, { breakdown }) => sum + breakdown.total, 0) +
      civPoints.reduce((sum, { amount }) => sum + amount, 0);
    const open = state.greatPeople.offers[cls] ?? [];
    return {
      cls,
      banked,
      cityPoints,
      civPoints,
      perTurn,
      faithPerTurn: pointsBecomeFaith(state, rules, civ, cls)
        ? pointsFaithAmount(rules, Math.max(0, perTurn))
        : 0,
      closed: open.length === 0 || (cls === prophet && !canStillGetProphet(state, rules, civ)),
      rivals: rivals.map(({ id }) => ({ civ: id, points: points(state, id, cls) })),
      offers: open.map((person) => {
        const cost = greatPersonCostDetails(state, rules, person);
        const pointsNeeded = Math.max(0, (cost ? cost.total * 10 : Infinity) - banked);
        return {
          person,
          cost,
          auto: auto.has(person),
          turns:
            pointsNeeded === 0 ? 0 : cost && perTurn > 0 ? Math.ceil(pointsNeeded / perTurn) : null,
          priority:
            cls === prophet || !cost
              ? []
              : rivals.flatMap(({ id }) =>
                  points(state, id, cls) >= cost.total * 10 &&
                  points(state, id, cls) > banked &&
                  !state.greatPeople.passed[id]?.includes(person)
                    ? [id]
                    : [],
                ),
          gold: patronagePriceDetails(state, ctx, civ, person, 'gold'),
          faith: patronagePriceDetails(state, ctx, civ, person, 'faith'),
        };
      }),
    };
  });
  const seen = Object.values(state.civs[civ]?.seen ?? {});
  const history = (Object.keys(state.greatPeople.claimed) as GreatPersonId[])
    .sort(
      (a, b) =>
        state.greatPeople.claimed[b]!.turn - state.greatPeople.claimed[a]!.turn ||
        (a < b ? -1 : a > b ? 1 : 0),
    )
    .map((person) => {
      const { civ: owner, city: claim, turn } = state.greatPeople.claimed[person]!;
      const city = claim === null ? undefined : state.cities[claim];
      const known = city && (city.owner === civ || isVisible(ctx, civ, city.tile));
      const memory =
        claim === null
          ? undefined
          : seen.find(({ city, cityPopulation }) => city === claim && cityPopulation !== null);
      return {
        person,
        turn,
        civ: met(owner) ? owner : null,
        city: !met(owner)
          ? null
          : known
            ? { name: city.customName, key: city.nameKey }
            : memory
              ? { name: memory.cityCustomName, key: memory.cityNameKey }
              : null,
      };
    });
  return { rows, history };
}

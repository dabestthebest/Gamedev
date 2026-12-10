import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { faithPrice, purchaseItem } from '#rules/cities/production.ts';
import type { RulesContext, Validation } from '#rules/engine/types.ts';
import { eraIndex } from '#rules/eras/ages.ts';
import type { CivId } from '#rules/state/ids.ts';
import { breakdownPart } from '#rules/tiles/selectors.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import { maxReligions, openSlots, prophetCost } from './prophets.ts';

export function religionDashboard(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: CivId,
  met: (id: CivId) => boolean,
  validate: (command: CommandOf<'PurchaseItem'>) => Validation,
  conversion: number,
) {
  const { rules } = ctx;
  const player = state.civs[viewer]!;
  const cities = Object.values(state.cities);
  const own = cities.filter(({ owner }) => owner === viewer);
  const current = cities.filter(
    ({ owner, tile }) => owner === viewer || isVisible(ctx, viewer, tile),
  );
  const remembered = Object.values(player.seen);
  const cityParts = own.map((city) => ({
    city: city.id,
    value: cityYields(state, ctx, city).faith,
  }));
  const civParts = (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ: viewer }) ?? []).flatMap(
    ({ effect, source }) =>
      source.kind === 'belief' &&
      effect.kind === 'yield.flat' &&
      effect.params.yield === 'faith' &&
      typeof effect.params.amount === 'number'
        ? [breakdownPart(source.id, effect.params.amount, 'add', source)]
        : [],
  );
  const religions = Object.values(state.religion.religions).map((religion) => {
    const holy = current.find(({ id }) => id === religion.holyCity);
    const memory = remembered.find(
      ({ city, cityPopulation }) => city === religion.holyCity && cityPopulation !== null,
    );
    return {
      id: religion.id,
      name: religion.customName,
      founder: met(religion.founder) ? religion.founder : null,
      holyCity: holy
        ? { nameKey: holy.nameKey, customName: holy.customName }
        : memory
          ? { nameKey: memory.cityNameKey, customName: memory.cityCustomName }
          : null,
      beliefs: [...religion.beliefs],
      following: current.filter(({ id }) => state.religion.cities[id]?.majority === religion.id)
        .length,
    };
  });
  const knownCivs = state.civs.filter(({ id, kind }) => kind === 'major' && met(id));
  const slots = openSlots(state, rules);
  return {
    faith: player.faith,
    income:
      cityParts.reduce((sum, { value }) => sum + value.total, conversion) +
      civParts.reduce((sum, { value }) => sum + value, 0),
    conversion,
    cityParts,
    civParts,
    religions,
    slots,
    maxSlots: maxReligions(state, rules),
    cost:
      slots > 0 && eraIndex(rules, state.eras.world) <= rules.constants.GP!.PROPHET_LAST_WORLD_ERA!
        ? prophetCost(state, rules)
        : null,
    prophetRace: knownCivs.map(({ id }) => ({
      civ: id,
      points: state.greatPeople.points[id]?.['gp.great_prophet'] ?? 0,
    })),
    pantheons: knownCivs.flatMap(({ id }) => {
      const belief = state.religion.pantheons[id];
      return belief ? [{ civ: id, belief }] : [];
    }),
    purchases: (purchaseItem.legal?.(state, viewer, ctx) ?? []).flatMap((command) => {
      if (
        command.currency !== 'faith' ||
        (command.item.kind !== 'unit' && command.item.kind !== 'building')
      )
        return [];
      const result = validate(command);
      if (!result.ok && result.reason !== 'ERR_CITY_NOT_ENOUGH_FAITH') return [];
      return [
        {
          command,
          item: command.item.id,
          price: faithPrice(state, ctx, state.cities[command.city]!, command.item),
        },
      ];
    }),
  };
}

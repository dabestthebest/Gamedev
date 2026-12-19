import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { ResourceId, WonderId } from '#rules/state/ids.ts';
import { availableCopies, resourcesOf, runningDeals } from '#rules/tiles/resources.ts';
import { resourceVisible } from '#rules/tech/selectors.ts';
import { strategicCapacity } from '#rules/units/supply.ts';
import { upgradePreview } from '#rules/units/upgrades.ts';
import { amenitySurplus, luxuryRecipients } from './amenities.ts';
import { cityHousing, cityYields, growthTurns } from './economy.ts';
import { productionTurns } from './production.ts';
import { goldBalance, unitUpkeep } from './treasury.ts';

type State = Readonly<GameState>;
type Context = RulesContext<Ruleset>;

export function cityReport(state: State, ctx: Context, viewer: number) {
  return Object.values(state.cities)
    .filter(({ owner }) => owner === viewer)
    .map((city) => ({
      city: city.id,
      yields: cityYields(state, ctx, city),
      growth: growthTurns(state, ctx, city),
      production: productionTurns(state, ctx, city),
      housing: cityHousing(state, ctx, city),
      amenities: amenitySurplus(state, ctx, city),
      loyalty: state.loyalty.cities[city.id]?.value,
    }));
}

export function reportDeals(state: State, viewer: number) {
  return runningDeals(state).filter(({ a, b }) => a === viewer || b === viewer);
}

export function resourceReport(state: State, ctx: Context, viewer: number) {
  const sources = resourcesOf(state, ctx, viewer);
  const capacity = strategicCapacity(state, ctx, viewer, availableCopies(state, ctx, viewer));
  const recipients = luxuryRecipients(state, ctx, viewer);
  const deals = reportDeals(state, viewer);
  return ((ctx.rules.order.res ?? []) as readonly ResourceId[]).flatMap((id) => {
    const kind = ctx.rules.records[id]?.class;
    if (kind !== 'luxury' && kind !== 'strategic') return [];
    const traded = deals.flatMap(({ items }) =>
      items.filter(({ item }) => item.kind === 'resource' && item.resource === id),
    );
    if (!traded.length && !resourceVisible(state, ctx.rules, id, viewer)) return [];
    return [
      {
        id,
        kind,
        sources: sources[id] ?? 0,
        cities: recipients.get(id) ?? [],
        capacity: capacity.get(id),
        traded,
      },
    ];
  });
}

export function goldReport(state: State, ctx: Context, viewer: number) {
  const upkeep = new Map<string, number>();
  for (const { unit, upkeep: cost } of unitUpkeep(state, ctx, viewer))
    upkeep.set(unit.type, (upkeep.get(unit.type) ?? 0) + cost);
  return { balance: goldBalance(state, ctx, viewer), upkeep };
}

export function wonderReport(
  state: State,
  ctx: Context,
  viewer: number,
  met: (id: number) => boolean,
) {
  return ((ctx.rules.order.won ?? []) as readonly WonderId[]).map((id) => {
    const built = state.wonders.built[id];
    if (built)
      return {
        id,
        status: 'built' as const,
        turn: built.turn,
        builder: built.civ === viewer || met(built.civ) ? built.civ : null,
      };
    const rivals = new Set<number>();
    for (const [tile, site] of Object.entries(state.wonders.sites)) {
      if (site.wonder !== id) continue;
      const city = state.cities[site.city];
      if (city?.owner === viewer) {
        const item = city.queue[0];
        return {
          id,
          status: 'own' as const,
          progress: site.progress,
          city: city.id,
          turns:
            item?.kind === 'wonder' && item.id === id && item.tile === Number(tile)
              ? productionTurns(state, ctx, city)
              : null,
        };
      }
      if (city && met(city.owner)) rivals.add(city.owner);
    }
    if (rivals.size) return { id, status: 'rivals' as const, rivals: rivals.size };
    return {
      id,
      status: state.tech.civs[viewer]?.known.some((tech) => tech === ctx.rules.records[id]?.tech)
        ? ('available' as const)
        : ('locked' as const),
    };
  });
}

export function reportUpgrades(state: State, ctx: Context, viewer: number) {
  let remaining = state.civs[viewer]?.gold ?? 0;
  const upgrades = [];
  for (const unit of Object.values(state.units)
    .filter(({ owner }) => owner === viewer)
    .sort((a, b) => b.xp - a.xp || a.id - b.id)) {
    const quote = upgradePreview(state, ctx, unit);
    if (!quote.ok) {
      if (quote.reason === 'ERR_UNITS_NOT_ENOUGH_GOLD') break;
      continue;
    }
    if (quote.gold > remaining) break;
    remaining -= quote.gold;
    upgrades.push({ unit: unit.id, gold: quote.gold });
  }
  return upgrades;
}

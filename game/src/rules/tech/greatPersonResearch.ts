import { hexRange, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import { int } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Effect, EffectTarget } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { neighbours } from '#rules/map/selectors.ts';
import type { TechId } from '#rules/state/ids.ts';
import { isExplored } from '#rules/visibility/selectors.ts';
import { boostTech, randomEurekaFallback } from './eurekas.ts';
import { civEra, eurekaPool, futureTechCost, hasEureka, techRow } from './selectors.ts';

export function applyGreatPersonResearch(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  target: EffectTarget,
  effect: Effect,
) {
  const city = target.kind === 'city' ? state.cities[target.city] : undefined;
  const civ = target.kind === 'civ' ? target.civ : city?.owner;
  const research = civ === undefined ? undefined : state.tech.civs[civ];
  if (civ === undefined || !research) return;
  const { rules } = ctx;
  const grant = (amount: number) => {
    research.overflow += amount;
    ctx.emit(
      { type: 'ResearchGranted', civ, amount, cause: 'greatPerson' },
      { civs: [civ], tiles: [], global: false },
    );
  };
  const fallback = () => grant(randomEurekaFallback(state, rules, civ));
  const { kind, tech, eras, count, pct, perMountain, perNaturalWonder } = effect.params;
  if (effect.kind === 'grant' && kind === 'eureka' && typeof tech === 'string') {
    const row = techRow(rules, tech as TechId);
    const fallsBack =
      !row || !hasEureka(row.id) || research.known.includes(row.id) || row.id in research.boosted;
    ctx.observeNamedEureka?.(fallsBack);
    if (fallsBack) fallback();
    else boostTech(state, ctx, civ, row, 'greatPerson');
  } else if (
    effect.kind === 'grant' &&
    kind === 'randomEureka' &&
    Array.isArray(eras) &&
    typeof count === 'number'
  ) {
    for (let draw = 0; draw < count; draw++) {
      const pool = eurekaPool(state, rules, civ, (era) => eras.includes(era));
      if (!pool.length) fallback();
      else {
        const index = int(state.meta.rng.greatPeople, 0, pool.length - 1);
        boostTech(state, ctx, civ, pool[index]!, 'greatPerson');
      }
    }
  } else if (effect.kind === 'science' && city) {
    const campus = Object.values(state.districts.byTile).find(
      (district) =>
        district.city === city.id &&
        district.complete &&
        (district.type === 'dist.campus' ||
          rules.records[district.type]?.replaces === 'dist.campus'),
    );
    const mountains = campus
      ? neighbours(state, campus.tile).filter(
          (tile) => state.map.tiles[tile]?.relief === 'mountain',
        ).length
      : 0;
    const { width, height } = state.map;
    const wonders = hexRange(toAxial(tileOffset(city.tile, width)), 3).filter((hex) => {
      const tile = tileIndex(toOffset(hex), width, height);
      return (
        tile !== null &&
        state.map.tiles[tile]?.naturalWonder != null &&
        isExplored(state, civ, tile)
      );
    }).length;
    const eraIndex = (era: string) => Number(rules.records[era]?.eraIndex);
    const current = eraIndex(civEra(state, ctx, civ));
    const costs = (rules.order.tech ?? []).flatMap((id) => {
      const row = techRow(rules, id as TechId);
      return row && !research.known.includes(row.id) && eraIndex(row.era) >= current
        ? [row.cost]
        : [];
    });
    const base = costs.length ? Math.min(...costs) : futureTechCost(rules, research.futureTechs);
    const number = (value: unknown) => (typeof value === 'number' ? value : 0);
    grant(
      Math.floor(
        (base *
          (number(pct) + mountains * number(perMountain) + wonders * number(perNaturalWonder))) /
          100,
      ),
    );
  }
}

import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { compareString } from '#core/sort.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { baseDistrictType, districtActive } from '#rules/districts/selectors.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CityId, ReligionId, TechId } from '#rules/state/ids.ts';
import { createCityReligion, recomputeFollowers } from './followers.ts';
import { stateReligion } from './founding.ts';
import { settleAttrition } from './missionaries.ts';
import { pressureParts } from './selectors.ts';
import type { PressureWorld } from './selectors.ts';

export function populationPressure(
  state: GameState,
  { city, from, to }: { city: CityId; from: number; to: number },
  ctx: RulesContext<Ruleset>,
) {
  if (!state.cities[city] || from === to) return;
  const record = createCityReligion(state, ctx, city);
  if (from > to) {
    recomputeFollowers(state, ctx, city, 'population', null, to);
    return;
  }
  for (let population = from + 1; population <= to; population++) {
    const key = record.majority ?? 'none';
    record.pressure[key] = (record.pressure[key] ?? 0) + ctx.rules.constants.REL!.GROWTH_PRESSURE!;
    recomputeFollowers(state, ctx, city, 'population', null, population);
  }
}

function pressureWorld(state: Readonly<GameState>, ctx: RulesContext<Ruleset>) {
  const { rules } = ctx;
  const religions = Object.values(state.religion.religions);
  const holyCities = new Map(religions.map(({ id, holyCity }) => [holyCity, id]));
  const holySites = new Set(
    Object.values(state.districts.byTile)
      .filter(
        (site) =>
          baseDistrictType(rules, site.type) === 'dist.holy_site' &&
          districtActive(state, rules, site),
      )
      .map(({ city }) => city),
  );
  const scripture = new Map(
    religions.map(({ id, founder, beliefs }) => {
      const known = state.tech.civs[founder]?.known ?? [];
      const sources = state.civs[founder]?.alive
        ? beliefs.flatMap((belief) =>
            ((rules.records[belief]?.effects ?? []) as Effect[]).flatMap(
              ({ kind, params, when }) =>
                kind === 'religionPressure.pct' &&
                params.from === 'religionCities' &&
                typeof params.pct === 'number' &&
                when.every(
                  ({ kind, params }) =>
                    kind === 'owner.knowsTech' && known.includes(params.tech as TechId),
                )
                  ? [
                      {
                        id: belief,
                        pct: effectAppliers['religionPressure.pct']({ pct: params.pct }),
                      },
                    ]
                  : [],
            ),
          )
        : [];
      return [id, sources] as const;
    }),
  );
  const policies = new Map(
    state.civs.map(({ id }) => [
      id,
      (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ: id }) ?? []).flatMap(
        ({ effect: { kind, scope, params }, source }) =>
          kind === 'religionPressure.pct' &&
          scope === 'civ' &&
          params.from === 'ownStateReligionCities' &&
          typeof params.pct === 'number'
            ? [{ id: source.id, pct: effectAppliers['religionPressure.pct']({ pct: params.pct }) }]
            : [],
      ),
    ]),
  );
  const stateReligions = new Map(state.civs.map(({ id }) => [id, stateReligion(state, id)]));
  const percentSources = (city: CityId, religion: ReligionId) => {
    const owner = state.cities[city]!.owner;
    return [
      ...(scripture.get(religion) ?? []),
      ...(stateReligions.get(owner) === religion ? (policies.get(owner) ?? []) : []),
    ];
  };
  const { width } = state.map;
  return {
    cities: Object.values(state.cities)
      .sort((a, b) => a.id - b.id)
      .map(({ id, tile, population }) => ({
        id,
        tile,
        population,
        holySite: holySites.has(id),
        holyCity: holyCities.get(id) ?? null,
        pressure: state.religion.cities[id]?.pressure ?? {},
        majority: state.religion.cities[id]?.majority ?? null,
      })),
    routes: Object.values(state.trade.routes).sort((a, b) => a.id - b.id),
    distance: (a, b) => hexDistance(toAxial(tileOffset(a, width)), toAxial(tileOffset(b, width))),
    percent: ({ id }, religion) =>
      percentSources(id, religion).reduce((sum, { pct }) => sum + pct, 0),
    percentSources,
  } satisfies PressureWorld & { percentSources: typeof percentSources };
}

export function pressureBreakdown(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: CityId,
) {
  const world = pressureWorld(state, ctx);
  const target = world.cities.find(({ id }) => id === city);
  if (!target) return {};
  const parts = pressureParts(world, target, ctx.rules.constants.REL!);
  const religions = new Set<ReligionId>(
    Object.keys(target.pressure).filter(
      (id) => id !== 'none' && target.pressure[id]! > 0,
    ) as ReligionId[],
  );
  for (const { religion } of parts) religions.add(religion);
  return Object.fromEntries(
    [...religions].sort(compareString).map((id) => {
      const percentages = new Map<string, number>();
      const additions = parts
        .filter(({ religion }) => religion === id)
        .map(({ label, params, value }) => {
          if (typeof params.city === 'number') {
            for (const { id: source, pct } of world.percentSources(params.city, id))
              percentages.set(source, (percentages.get(source) ?? 0) + pct);
          }
          return { op: 'add' as const, label, params, value, pct: null, source: null };
        });
      return [
        id,
        {
          unit: 'int' as const,
          total: additions.reduce((sum, { value }) => sum + value, 0),
          parts: additions,
          hints: [...percentages]
            .sort(([a], [b]) => compareString(a, b))
            .map(([source, pct]) => ({
              label: 'BD_REL_PCT',
              params: { source, pct },
            })),
        },
      ];
    }),
  );
}

export function settlePressure(state: GameState, ctx: RulesContext<Ruleset>) {
  const world = pressureWorld(state, ctx);
  const additions = world.cities.map((city) =>
    pressureParts(world, city, ctx.rules.constants.REL!),
  );
  for (const [index, { id }] of world.cities.entries()) {
    const record = createCityReligion(state, ctx, id);
    for (const { religion, value } of additions[index]!)
      record.pressure[religion] = (record.pressure[religion] ?? 0) + value;
  }
  for (const { id } of world.cities) recomputeFollowers(state, ctx, id, 'pressure');
  settleAttrition(state, ctx);
  const expiry = state.meta.turn + 1;
  for (const { id } of world.cities) {
    const city = state.religion.cities[id]!;
    if (city.inquisitionReadyTurn !== null && city.inquisitionReadyTurn <= expiry)
      city.inquisitionReadyTurn = null;
    if (city.immuneUntil !== null && city.immuneUntil <= expiry) city.immuneUntil = null;
  }
}

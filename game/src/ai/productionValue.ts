import { hexRing, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import { int, rngFor } from '#core/rng.ts';
import { canStillGetProphet, cityYields, publicAvailableMoments } from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Context = Parameters<typeof aiView>[2];
type City = GameState['cities'][number];
type Focus = GameState['ai'][number]['focus'];
type Item = Extract<Command, { type: 'SetQueue' }>['items'][number];
type Wonder = Extract<Item, { kind: 'wonder' }>;
type Repair = Extract<Item, { kind: 'repair' }>;

type Tier = 'A' | 'B' | 'C';
const wonderTiers: Partial<Record<Wonder['id'], readonly [Tier, Tier, Tier]>> = {
  'won.stonehenge': ['C', 'C', 'B'],
  'won.hanging_gardens': ['B', 'B', 'B'],
  'won.pyramids': ['B', 'B', 'A'],
  'won.oracle': ['C', 'B', 'A'],
  'won.great_library': ['C', 'A', 'B'],
  'won.colossus': ['C', 'B', 'B'],
  'won.colosseum': ['B', 'C', 'A'],
  'won.terracotta_army': ['A', 'C', 'C'],
  'won.machu_picchu': ['B', 'B', 'B'],
  'won.angkor_wat': ['B', 'B', 'B'],
  'won.alhambra': ['A', 'C', 'B'],
  'won.forbidden_city': ['B', 'B', 'A'],
  'won.venetian_arsenal': ['B', 'C', 'C'],
  'won.oxford_university': ['C', 'A', 'C'],
  'won.ruhr_valley': ['A', 'A', 'B'],
  'won.big_ben': ['B', 'B', 'B'],
  'won.broadway': ['C', 'C', 'A'],
  'won.estadio_do_maracana': ['C', 'C', 'A'],
};

const yields = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;

export function productionValue(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  focus: Focus,
  view: View,
) {
  const { AIWORLD, AIOPERATIONS, AIPLANNING } = ctx.rules.constants;
  const jitter = AIPLANNING?.UTILITY_JITTER_PCT;
  if (jitter === undefined || !AIWORLD || !AIPLANNING) return;
  const rng = rngFor(state.meta.setup.seed, 'ai', state.meta.turn, civ);
  const topChoices =
    ctx.rules.aiProfiles?.difficulties[state.meta.setup.difficulty]?.aiTopChoices ?? 1;
  const personality = view.memory?.numbers;
  const builder = (personality?.['pers.builder'] ?? 100) / 100;
  const yieldWeight = (kind: string) => {
    const weight =
      AIPLANNING[`${(focus ?? 'balanced').toUpperCase()}_W_${kind.toUpperCase()}`]! / 100;
    if (kind === 'science') return (weight * (personality?.['pers.science'] ?? 100)) / 100;
    if (kind === 'faith') return (weight * (view.religionWeight + 1)) / 2;
    return weight;
  };
  return {
    pickRank: (count: number) =>
      topChoices > 1 && count > 1 ? int(rng, 0, Math.min(topChoices, count) - 1) : 0,
    topChoices,
    buildingYieldValue: (kind: string) => yieldWeight(kind) * builder,
    score: (value: number, turns: number) =>
      (value * (100 + int(rng, -jitter, jitter))) / (100 * Math.max(1, turns)),
    project: (item: Extract<Item, { kind: 'project' }>) =>
      yieldWeight(String(ctx.rules.records[item.id]?.yield)),
    repair: (city: City, item: Repair) => {
      const district = state.districts.byTile[item.tile]!;
      const repaired =
        item.building === null
          ? { ...district, pillaged: false }
          : {
              ...district,
              buildings: district.buildings.map((building) =>
                building.id === item.building ? { ...building, pillaged: false } : building,
              ),
            };
      const before = cityYields(state, ctx, city);
      const after = cityYields(
        {
          ...state,
          districts: {
            ...state.districts,
            byTile: { ...state.districts.byTile, [item.tile]: repaired },
          },
        },
        ctx,
        city,
      );
      return (
        (2 *
          yields.reduce(
            (sum, kind) => sum + yieldWeight(kind) * (after[kind].total - before[kind].total),
            0,
          )) /
        10
      );
    },
    wonder: (city: City, item: Wonder) => {
      if (!focus) return undefined;
      const tiers = wonderTiers[item.id];
      if (!tiers) return undefined;
      let tier = tiers[focus === 'domination' ? 0 : focus === 'science' ? 1 : 2]!;
      if (item.id === 'won.stonehenge') {
        const { width, height } = state.map;
        const stoneKnown = hexRing(toAxial(tileOffset(item.tile, width)), 1).some((point) => {
          const at = tileIndex(toOffset(point), width, height);
          return at !== null && view.automation.resource(at) === 'res.stone';
        });
        if (!stoneKnown) return undefined;
        if (!canStillGetProphet(state, ctx.rules, civ)) return undefined;
        if (view.religionWeight >= 2) tier = tier === 'C' ? 'B' : 'A';
      }
      if (item.id === 'won.colossus' && !view.naval.coastal.some(({ id }) => id === city.id))
        return undefined;
      if (item.id === 'won.venetian_arsenal') {
        const share = view.naval.overseas()
          ? AIOPERATIONS?.NAVAL_SHARE_OVERSEAS
          : view.naval.mapType === 'maptype.pangaea'
            ? AIOPERATIONS?.NAVAL_SHARE_PANGAEA
            : AIOPERATIONS?.NAVAL_SHARE_CONTINENTS;
        if ((share ?? 0) < 25) return undefined;
      }
      const eras = ctx.rules.order.era ?? [];
      const old =
        eras.indexOf(String(ctx.rules.records[item.id]?.era)) < eras.indexOf(state.eras.world);
      const moment = publicAvailableMoments(state, ctx, civ).find(
        ({ id }) => id === (old ? 'moment.wonder_built_old' : 'moment.wonder_built'),
      );
      return (
        AIWORLD[`WONDER_VALUE_${tier}`]! * builder +
        (Math.max(0, moment?.score ?? 0) * AIPLANNING.ERA_SCORE_VALUE!) / 10
      );
    },
  };
}

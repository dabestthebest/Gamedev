import { decodeBitset, hasBit } from '#core/bitset.ts';
import { pctOf } from '#core/fixed.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type {
  AssumedSite,
  DistrictTypeId,
  GameState,
  WonderId,
  createContext,
} from '#rules/api.ts';
import {
  baseDistrictType,
  districtAvailable,
  districtPlanPlacements,
  siteScore,
  tileLoss,
} from '#rules/districts/selectors.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { wonderPlacements } from '#rules/wonders/selectors.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type City = GameState['cities'][number];
type Focus = GameState['ai'][number]['focus'];
type CityPlan = GameState['ai'][number]['cityPlans'][number];
type Options = {
  focus?: Focus;
  wonders?: readonly WonderId[];
  explored?: (tile: number) => boolean;
  previous?: Readonly<CityPlan>;
  otherPlans?: Readonly<Record<number, CityPlan>>;
  observe?: (entries: (AssumedSite & { score: number })[]) => void;
};

export function cityPlanTypes(state: Readonly<GameState>, ctx: Context, city: City) {
  const present = new Set(
    Object.values(state.districts.byTile)
      .filter((district) => district.city === city.id)
      .map(({ type }) => baseDistrictType(ctx.rules, type)),
  );
  return ((ctx.rules.order.dist ?? []) as DistrictTypeId[]).filter(
    (id) =>
      (ctx.rules.records[id]?.specialty === true || id === 'dist.aqueduct') &&
      !present.has(baseDistrictType(ctx.rules, id)) &&
      districtAvailable(state, ctx.rules, city, id, true),
  );
}

export function cityPlanWeight(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  type: DistrictTypeId,
  focus: Focus,
) {
  const plan = ctx.rules.records[type]?.plan as { weights?: Record<string, number> } | undefined;
  const weight = plan?.weights?.[focus ?? 'none'] ?? 100;
  if (focus === null) return weight;
  if (type === 'dist.holy_site') {
    const leader = state.civs[city.owner]?.leader;
    const religion = leader ? ctx.rules.records[leader]?.religionWeight : undefined;
    return pctOf(weight, typeof religion === 'number' ? religion * 10 : 100);
  }
  return baseDistrictType(ctx.rules, type) === 'dist.campus'
    ? pctOf(weight, state.ai[city.owner]?.numbers['pers.science'] ?? 100)
    : weight;
}

export function planCity(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  { focus = null, wonders = [], explored, previous, otherPlans, observe }: Options = {},
): AssumedSite[] {
  const { owner } = city;
  const constants = ctx.rules.constants.AI;
  const civ = state.civs[owner];
  const bits =
    !explored && civ?.kind === 'major'
      ? decodeBitset(civ.explored, state.map.tiles.length)
      : undefined;
  const known = explored ?? (bits ? (tile: number) => hasBit(bits, tile) : undefined);
  const isKnown = (tile: number) => known?.(tile) ?? true;
  const assumed = Object.entries(otherPlans ?? state.ai[owner]?.cityPlans ?? {}).flatMap(
    ([id, sites]) =>
      Number(id) !== city.id && state.cities[Number(id)]?.owner === owner
        ? Object.entries(sites).flatMap(([key, kind]) => {
            const tile = Number(key);
            return isKnown(tile) &&
              !state.districts.byTile[tile] &&
              !state.wonders.sites[tile] &&
              !Object.values(state.wonders.built).some((wonder) => wonder.tile === tile)
              ? [{ tile, kind }]
              : [];
          })
        : [],
  );
  const occupied = new Set(assumed.map(({ tile }) => tile));
  const types = cityPlanTypes(state, ctx, city);
  const candidates = new Map<AssumedSite['kind'], number[]>();
  for (const id of types)
    candidates.set(
      id,
      districtPlanPlacements(state, ctx, city, id).flatMap(({ tile, valid }) =>
        valid && isKnown(tile) && !occupied.has(tile) ? [tile] : [],
      ),
    );
  for (const wonder of new Set(wonders))
    candidates.set(
      wonder,
      wonderPlacements(state, ctx, city, wonder, { assumeOwned: true }).flatMap(
        ({ tile, valid }) =>
          valid && isKnown(tile) && !occupied.has(tile) && !state.wonders.sites[tile] ? [tile] : [],
      ),
    );
  const foreign = Object.values(state.cities).filter(
    (other) =>
      other.owner !== owner &&
      state.civs[other.owner]?.kind === 'major' &&
      state.diplomacy.pairs[`${Math.min(owner, other.owner)}:${Math.max(owner, other.owner)}`]
        ?.met != null,
  );
  const nearest = (tile: number) => {
    const point = toAxial(tileOffset(tile, state.map.width));
    return Math.min(
      ...foreign.map((other) =>
        hexDistance(point, toAxial(tileOffset(other.tile, state.map.width))),
      ),
    );
  };
  const score = ({ kind, tile }: AssumedSite, plan: readonly AssumedSite[]) => {
    const context = [...assumed, ...plan.filter((site) => site.tile !== tile)];
    if (kind === 'dist.aqueduct') return -tileLoss(state, ctx, owner, tile, context);
    if (kind.startsWith('won.')) {
      const theaters = neighbours(state, tile).filter((at) => {
        const district = state.districts.byTile[at];
        const nearby =
          district && state.cities[district.city]?.owner === owner
            ? district.type
            : context.find((site) => site.tile === at)?.kind;
        return nearby && baseDistrictType(ctx.rules, nearby) === 'dist.theater_square';
      });
      return (
        theaters.length * (constants?.AI_PLAN_WONDER_TS_BONUS ?? 20) -
        tileLoss(state, ctx, owner, tile, context)
      );
    }
    const type = kind as DistrictTypeId;
    return (
      siteScore(
        state,
        ctx,
        owner,
        type,
        tile,
        context,
        cityPlanWeight(state, ctx, city, type, focus),
        known,
      ) +
      (type === 'dist.encampment' && nearest(tile) < nearest(city.tile)
        ? (constants?.AI_PLAN_ENCAMP_FRONT ?? 20)
        : 0)
    );
  };
  const plan: AssumedSite[] = [];
  const best = (kind: AssumedSite['kind']) =>
    (candidates.get(kind) ?? [])
      .filter((tile) => !plan.some((entry) => entry.tile === tile))
      .map((tile) => ({ tile, kind, score: score({ tile, kind }, plan) }))
      .sort((a, b) => b.score - a.score || a.tile - b.tile)[0];
  const reserve = (kind: AssumedSite['kind']) => {
    const site = best(kind);
    if (site) plan.push({ tile: site.tile, kind });
  };
  reserve('dist.aqueduct');
  for (const wonder of new Set(wonders)) reserve(wonder);
  const ranked = types
    .filter((id) => id !== 'dist.aqueduct')
    .map(best)
    .filter((site) => site !== undefined)
    .sort((a, b) => b.score - a.score || a.tile - b.tile);
  for (const { kind } of ranked) reserve(kind);

  plan.sort((a, b) => a.tile - b.tile);
  const specialty = (kind: AssumedSite['kind']) => ctx.rules.records[kind]?.specialty === true;
  for (const [index, a] of plan.entries()) {
    if (!specialty(a.kind)) continue;
    for (const b of plan.slice(index + 1)) {
      if (
        !specialty(b.kind) ||
        !candidates.get(a.kind)?.includes(b.tile) ||
        !candidates.get(b.kind)?.includes(a.tile)
      )
        continue;
      const before = score(a, plan) + score(b, plan);
      [a.kind, b.kind] = [b.kind, a.kind];
      if (score(a, plan) + score(b, plan) <= before) [a.kind, b.kind] = [b.kind, a.kind];
    }
  }
  if (previous) {
    const prior = Object.entries(previous).map(([tile, kind]) => ({ tile: Number(tile), kind }));
    if (
      prior.length &&
      plan.every(({ kind }) => prior.some((site) => site.kind === kind)) &&
      prior.every(({ tile, kind }) => candidates.get(kind)?.includes(tile))
    ) {
      const total = (entries: AssumedSite[]) =>
        entries.reduce((sum, entry) => sum + score(entry, entries), 0);
      const old = total(prior);
      const proposed = total(plan);
      if (
        proposed <= old ||
        proposed - old < pctOf(Math.abs(old), constants?.AI_PLAN_REPLAN_GAIN_PCT ?? 15)
      ) {
        if (observe) observe(prior.map((site) => ({ ...site, score: score(site, prior) })));
        return prior;
      }
    }
  }
  if (observe) observe(plan.map((site) => ({ ...site, score: score(site, plan) })));
  return plan;
}

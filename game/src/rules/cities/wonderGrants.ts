import { pctOf } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { militaryOccupies } from '#rules/districts/sites.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { City, QueueItem } from '#rules/state/types.ts';
import { completeWonder, setWonderProgress } from '#rules/wonders/sites.ts';

export function grantWonderProduction(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  effect: Effect,
) {
  const { matchPct, matchEras, otherPct } = effect.params;
  if (typeof matchPct !== 'number' || typeof otherPct !== 'number' || !Array.isArray(matchEras))
    return;
  const front = city.queue[0];
  const queuedTile = front?.kind === 'wonder' ? front.tile : undefined;
  const order = ctx.rules.order.won ?? [];
  const choice = Object.entries(state.wonders.sites)
    .filter(([, site]) => site.city === city.id)
    .sort(
      ([a, left], [b, right]) =>
        Number(queuedTile === Number(b)) - Number(queuedTile === Number(a)) ||
        right.progress - left.progress ||
        order.indexOf(left.wonder) - order.indexOf(right.wonder),
    )[0];
  if (!choice) return;
  const [key, site] = choice;
  const tile = Number(key);
  const row = ctx.rules.records[site.wonder];
  if (typeof row?.cost !== 'number' || typeof row.era !== 'string') return;
  const production = pctOf(row.cost, matchEras.includes(row.era) ? matchPct : otherPct);
  ctx.observeProduction?.(state, city.owner, 'other', production);
  ctx.observeSiteProgress?.(
    city.owner,
    'wonder',
    'other',
    Math.min(production, Math.max(0, row.cost - site.progress)),
  );
  setWonderProgress(state, tile, site.progress + production);
  if (site.progress < row.cost || militaryOccupies(state, ctx.rules, city, tile)) return;

  finishWonder(state, ctx, city, tile, row.cost, production);
}

export function finishWonder(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  city: City,
  tile: number,
  cost: number,
  production: number,
) {
  const site = state.wonders.sites[tile]!;
  const item = { kind: 'wonder', id: site.wonder, tile } satisfies QueueItem;
  const { excess, losses } = completeWonder(state, ctx, tile);
  city.overflow = Math.min(city.overflow + excess, Math.max(city.overflow, cost, production));
  const remove = (target: City) => {
    const length = target.queue.length;
    target.queue = target.queue.filter(
      (entry) => entry.kind !== 'wonder' || entry.id !== site.wonder,
    );
    return length > 0 && target.queue.length === 0;
  };
  const scope = (target: City) => ({ tiles: [target.tile], civs: [target.owner], global: false });
  for (const loss of losses) {
    const rival = state.cities[loss.city]!;
    rival.overflow += loss.refund;
    if (remove(rival)) ctx.emit({ type: 'QueueEmpty', city: rival.id }, scope(rival));
  }
  const emptied = remove(city);
  ctx.emit({ type: 'ItemProduced', city: city.id, item, unit: null }, scope(city));
  if (emptied) ctx.emit({ type: 'QueueEmpty', city: city.id }, scope(city));
}

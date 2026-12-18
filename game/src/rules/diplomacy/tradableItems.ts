import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, I18nKey, ResourceId } from '#rules/state/ids.ts';
import { isExplored } from '#rules/visibility/selectors.ts';
import { spareOwnCopies } from './dealItems.ts';
import { remainingGpt, validateDeal } from './deals.ts';
import { denouncementBlocks } from './denounce.ts';
import { peaceLimits, validatePeace } from './peace.ts';
import { attitude, isMet } from './selectors.ts';
import type { DealItem } from './slice.ts';

export function tradableItems(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: CivId,
  other: CivId,
  mode: 'trade' | 'gift' | 'peace' = 'trade',
) {
  if (viewer === other || !isMet(state, viewer, other)) return null;
  const peace = mode === 'peace';
  const hostile = attitude(state, ctx.rules, other, viewer, ctx.options)?.band === 'hostile';
  const inventory = (giver: CivId, receiving: boolean) => {
    const treasury = state.civs[giver]!.gold;
    const caps = peace
      ? peaceLimits(state, ctx, giver)
      : { gold: treasury, goldPerTurn: remainingGpt(state, ctx, giver) };
    function entry(item: DealItem, limit: number | null) {
      const terms = {
        kind: peace ? ('peace' as const) : ('deal' as const),
        give: receiving ? [] : [item],
        take: receiving ? [item] : [],
      };
      const reason: I18nKey | null =
        mode === 'trade' &&
        denouncementBlocks(state, ctx.rules, viewer, other, { ...terms, take: [item] })
          ? 'ERR_DIP_DENOUNCED'
          : mode === 'trade' && hostile
            ? 'DIP_REJECT_HOSTILE'
            : terms.kind === 'peace'
              ? validatePeace(state, ctx, viewer, other, { ...terms, kind: 'peace' })
              : validateDeal(state, ctx, viewer, other, { ...terms, kind: 'deal' });
      return { item, limit, reason };
    }
    const resources = (ctx.rules.order.res ?? []).flatMap((id) =>
      ['luxury', 'strategic'].includes(String(ctx.rules.records[id]?.class))
        ? [id as ResourceId]
        : [],
    );
    return {
      treasury,
      items: [
        entry({ kind: 'gold', amount: Math.min(10, caps.gold) }, caps.gold),
        entry({ kind: 'goldPerTurn', amount: 10 }, caps.goldPerTurn),
        ...resources.map((resource) =>
          entry(
            { kind: 'resource', resource },
            Math.max(0, spareOwnCopies(state, ctx, giver, resource)),
          ),
        ),
        entry({ kind: 'openBorders' }, null),
        ...(peace
          ? Object.values(state.cities)
              .filter(
                ({ owner, tile }) =>
                  owner === giver && (giver === viewer || isExplored(state, viewer, tile)),
              )
              .sort((a, b) => a.id - b.id)
              .map(({ id }) => entry({ kind: 'city', city: id }, null))
          : []),
      ],
    };
  };
  return { give: inventory(viewer, false), take: mode === 'gift' ? null : inventory(other, true) };
}

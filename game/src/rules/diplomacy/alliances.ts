import { int } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EffectProvider } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, TechId } from '#rules/state/ids.ts';
import { boostTech } from '#rules/tech/eurekas.ts';
import { hasEureka, techRow } from '#rules/tech/selectors.ts';
import { allianceLevel, pairOf } from './selectors.ts';

function grantEureka(state: GameState, ctx: RulesContext<Ruleset>, civ: CivId, ally: CivId) {
  const research = state.tech.civs[civ];
  if (!research) return;
  const pool = (state.tech.civs[ally]?.known ?? [])
    .flatMap((id: TechId) => {
      const row = techRow(ctx.rules, id);
      return row && hasEureka(id) && !research.known.includes(id) && !(id in research.boosted)
        ? [row]
        : [];
    })
    .sort((a, b) => a.col - b.col || a.row - b.row);
  if (pool.length)
    boostTech(state, ctx, civ, pool[int(state.meta.rng.general, 0, pool.length - 1)]!, 'alliance');
}

export function updateAlliances(state: GameState, ctx: RulesContext<Ruleset>) {
  const turn = state.meta.turn;
  const majors = state.civs
    .filter(({ alive, kind }) => alive && kind === 'major')
    .map(({ id }) => id)
    .sort((a, b) => a - b);
  for (const a of majors)
    for (const b of majors) {
      if (a >= b) continue;
      const alliance = pairOf(state, a, b)?.alliance;
      if (!alliance) continue;
      const { DIP } = ctx.rules.constants;
      if (turn > alliance.since) {
        alliance.points += allianceLevel(state, ctx.rules, a, b)!.perTurn.total;
        for (const level of [2, 3] as const) {
          const threshold =
            level === 2 ? DIP!.ALLIANCE_LEVEL2_POINTS! : DIP!.ALLIANCE_LEVEL3_POINTS!;
          if (alliance.level < level && alliance.points >= threshold) {
            alliance.level = level;
            ctx.emit(
              { type: 'AllianceLevelUp', a, b, level },
              { civs: [a, b], tiles: [], global: false },
            );
          }
        }
      }
      if (
        alliance.level >= 2 &&
        (alliance.lastEurekaTurn === null ||
          turn - alliance.lastEurekaTurn >= DIP!.ALLIANCE_EUREKA_INTERVAL!)
      ) {
        grantEureka(state, ctx, a, b);
        grantEureka(state, ctx, b, a);
        alliance.lastEurekaTurn = turn;
      }
    }
}

export const allianceEffects: EffectProvider = (state, ctx, target) => {
  if (target.kind !== 'civ') return [];
  const { DIP } = (ctx.rules as Ruleset).constants;
  const entries: ReturnType<EffectProvider>[number][] = [];
  const allies: CivId[] = [];
  for (const { id, alive } of state.civs) {
    const level = alive && pairOf(state, target.civ, id)?.alliance?.level;
    if (!level) continue;
    const source = { kind: 'alliance' as const, id: 'BD_DIP_ALLIANCE', civ: id, city: null };
    entries.push({
      source,
      effect: {
        kind: 'tradeRoute.yield',
        scope: 'civ',
        when: [],
        params: {
          partnerCiv: id,
          routeKind: 'international',
          yield: 'gold',
          amount: DIP!.ALLIANCE_ROUTE_GOLD!,
        },
      },
    });
    if (level >= 2)
      entries.push({
        source,
        effect: {
          kind: 'vision.grant',
          scope: 'civ',
          when: [],
          params: { giver: id, extent: 'territory' },
        },
      });
    if (level === 3) allies.push(id);
  }
  if (allies.length)
    entries.push({
      source: { kind: 'alliance', id: 'BD_DIP_ALLIANCE_COMBAT', civ: target.civ, city: null },
      effect: {
        kind: 'combat.strength',
        scope: 'civ',
        params: { amount: DIP!.ALLIANCE_COMBAT_BONUS! },
        when: [
          { kind: 'combat.opponentCommonEnemy', params: { allies: allies.sort((a, b) => a - b) } },
        ],
      },
    });
  return entries;
};

import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { Effect, EffectProvider } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { neighbours } from '#rules/map/selectors.ts';
import type { NaturalWonderId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { grantUnitXp } from '#rules/units/experience.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { civEraIndex } from './clearCamp.ts';

export function discoverWonders(
  state: GameState,
  { civ, tiles, unit }: Extract<GameEvent, { type: 'TilesRevealed' }>,
  ctx: RulesContext<Ruleset>,
) {
  if (state.civs[civ]?.kind !== 'major') return;
  const revealed = new Set(tiles);
  const discoverer = unit === null ? undefined : state.units[unit];
  const recon =
    discoverer && ctx.rules.records[discoverer.type]?.class === 'uclass.recon'
      ? discoverer
      : undefined;
  const turn = state.meta.turn;
  for (const wonder of (ctx.rules.order.nw ?? []) as NaturalWonderId[]) {
    const record = state.world.naturalWonders[wonder];
    if (
      !record ||
      record.discoveredBy.includes(civ) ||
      !record.tiles.some((at) => revealed.has(at))
    )
      continue;
    record.discoveredBy.push(civ);
    record.firstTurn ??= turn;
    const first = record.firstTurn === turn;
    const scope = { tiles: [], civs: [civ], global: false };
    ctx.emit(
      { type: 'NaturalWonderDiscovered', civ, wonder, first, unit: recon?.id ?? null },
      scope,
    );
    if (first) {
      const { WORLD } = ctx.rules.constants;
      const era = civEraIndex(state, ctx.rules, civ);
      const amount = Math.floor(
        ((WORLD?.NW_FIRST_GOLD ?? 50) * 10 * (100 + era * (WORLD?.VILLAGE_ERA_STEP_PCT ?? 50))) /
          100,
      );
      ctx.emit(
        {
          type: 'EffectGranted',
          target: { kind: 'civ', civ },
          effect: { kind: 'gold', scope: 'civ', params: { amount }, when: [] },
          source: { kind: 'naturalWonder', id: wonder, civ, city: null },
        },
        scope,
      );
    }
    if (recon) grantUnitXp(state, ctx, recon, ctx.rules.constants.UNIT?.XP_RECON_WONDER ?? 10);
  }
}

export function checkAlpineTraining(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
  path: readonly TileIndex[],
) {
  if (
    state.civs[unit.owner]?.kind === 'barbarian' ||
    unitSlot(ctx.rules, unit.type) !== 'military' ||
    state.world.alpineUnits.includes(unit.id)
  )
    return;
  if (
    path.some(
      (tile) =>
        state.map.tiles[tile]?.naturalWonder !== 'nw.matterhorn' &&
        neighbours(state, tile).some(
          (at) => state.map.tiles[at]?.naturalWonder === 'nw.matterhorn',
        ),
    )
  )
    state.world.alpineUnits.push(unit.id);
}

export const naturalWonderEffects: EffectProvider = (state, ctx, target) => {
  const rules = ctx.rules as Ruleset;
  if (target.kind !== 'unit') return [];
  const unit = state.units[target.unit];
  if (!unit || !state.world.alpineUnits.includes(unit.id)) return [];
  const id = 'nw.matterhorn';
  const effects = rules.records[id]?.effects as Effect[] | undefined;
  return (effects ?? []).map((effect) => ({
    effect,
    source: { kind: 'naturalWonder', id, civ: unit.owner, city: null },
  }));
};

import { adjacency, applyCommand, createContext, isVisible } from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type Context = Parameters<typeof aiView>[2];
type Pillage = Extract<Command, { type: 'Pillage' }>;

export function pillageValue(
  state: Readonly<GameState>,
  ctx: Context,
  command: Pillage,
  religionWeight: number,
) {
  const { tile, civ } = command;
  if (!isVisible(ctx, civ, tile)) return 0;
  const scratch = JSON.parse(JSON.stringify(state)) as GameState;
  const preview = createContext(ctx.rules);
  preview.cache.visible = new Map(
    [...ctx.cache.visible].map(([id, tiles]) => [id, new Set(tiles)]),
  );
  const result = applyCommand(scratch, command, preview);
  if (!result.ok) return 0;
  const event = result.events.find(({ type }) => type === 'Pillaged');
  if (event?.type !== 'Pillaged') return 0;
  const tuning = ctx.rules.constants.AIREWARDS!;
  const weights = {
    food: tuning.PILLAGE_FOOD_WEIGHT! / 10,
    production: tuning.PILLAGE_PRODUCTION_WEIGHT! / 10,
    gold: tuning.PILLAGE_GOLD_WEIGHT! / 10,
    science: tuning.PILLAGE_SCIENCE_WEIGHT! / 10,
    culture: tuning.PILLAGE_CULTURE_WEIGHT! / 10,
    faith: (religionWeight + 1) * (tuning.PILLAGE_FAITH_WEIGHT! / 10),
  };
  const kinds = Object.keys(weights) as (keyof typeof weights)[];
  const loot = kinds.reduce((sum, kind) => sum + weights[kind] * event.loot[kind], 0);
  const row = ctx.rules.records[event.id];
  const yields = row?.yields as Partial<typeof weights> | undefined;
  const effects = row?.effects as
    readonly { kind: string; params: { amount?: number }; when: readonly unknown[] }[] | undefined;
  const site = event.target === 'district' ? state.districts.byTile[tile] : undefined;
  const owner = state.map.tiles[tile]!.owner;
  const adjacent =
    site && owner !== null && row?.adjacencyYield
      ? adjacency(state, { ...ctx, providedEffects: () => [] }, owner, site.type, tile, [], (at) =>
          isVisible(ctx, civ, at),
        ).total
      : 0;
  const denial =
    adjacent +
    kinds.reduce((sum, kind) => sum + (yields?.[kind] ?? 0), 0) +
    (effects ?? []).reduce(
      (sum, effect) =>
        effect.kind === 'yield.flat' && !effect.when.length
          ? sum + (effect.params.amount ?? 0)
          : sum,
      0,
    );
  return (
    loot +
    ctx.rules.constants.AIOPERATIONS!.PILLAGE_DENIAL_W! *
      denial *
      tuning.PILLAGE_DENIAL_MULT! *
      ctx.rules.constants.AI!.LUMP_TURNS!
  );
}

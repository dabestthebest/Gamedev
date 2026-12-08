import { clamp, pctOf } from '#core/fixed.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { Refusal, RulesContext } from '#rules/engine/types.ts';
import type { CityId } from '#rules/state/ids.ts';
import type { QueueItem } from '#rules/state/types.ts';
import type { ActiveEffect, EffectSource } from './types.ts';

type Part = {
  kind: 'base' | 'flat' | 'percent' | 'clamp';
  amount: number;
  source: EffectSource | null;
};

export function applyEffects(
  base: readonly number[],
  effects: readonly ActiveEffect[],
  contribution: (entry: ActiveEffect) => { kind: 'flat' | 'percent'; amount: number } | null,
  bounds?: { min: number; max: number },
): { total: number; parts: Part[] } {
  const parts: Part[] = base.map((amount) => ({ kind: 'base', amount, source: null }));
  let total = base.reduce((sum, value) => sum + value, 0);
  let percent = 0;
  for (const entry of effects) {
    const part = contribution(entry);
    if (part?.kind === 'flat') {
      total += part.amount;
      parts.push({ ...part, source: entry.source });
    } else if (part?.kind === 'percent') {
      percent += part.amount;
    }
  }
  if (percent !== 0) {
    const amount = pctOf(total, percent);
    total += amount;
    parts.push({ kind: 'percent', amount, source: null });
  }
  if (bounds) {
    const bounded = clamp(total, bounds.min, bounds.max);
    if (bounded !== total) parts.push({ kind: 'clamp', amount: bounded - total, source: null });
    total = bounded;
  }
  return { total, parts };
}

export type ItemGateMode = 'queue' | 'purchase' | 'complete';
export type ItemGate<R = unknown> = (
  state: Readonly<GameState>,
  ctx: RulesContext<R>,
  city: CityId,
  item: QueueItem,
  mode: ItemGateMode,
) => Refusal | 'blocked' | null;

export function runItemGates<R>(
  gates: readonly ItemGate<R>[],
  state: Readonly<GameState>,
  ctx: RulesContext<R>,
  city: CityId,
  item: QueueItem,
  mode: ItemGateMode,
): Refusal | 'blocked' | null {
  for (const gate of gates) {
    const result = gate(state, ctx, city, item, mode);
    if (result === 'blocked' && mode !== 'complete')
      throw new Error('Item gate blocked outside completion');
    if (result !== null) return result;
  }
  return null;
}

import type { GameEvent } from '#rules/api.ts';
import type { Row } from './collectors.ts';
import { quartiles } from './statistics.ts';

export function groupBy<T, K>(items: readonly T[], key: (item: T) => K) {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const id = key(item);
    const group = groups.get(id);
    if (group) group.push(item);
    else groups.set(id, [item]);
  }
  return groups;
}

export function eventsOf<K extends GameEvent['type']>(events: readonly GameEvent[], type: K) {
  return events.filter((event): event is Extract<GameEvent, { type: K }> => event.type === type);
}

export function row(metric: string, value: number | null, min?: number, max?: number): Row {
  const band =
    min === undefined
      ? max === undefined
        ? 'informational'
        : `≤ ${max}`
      : max === undefined
        ? `≥ ${min}`
        : `${min}–${max}`;
  return {
    metric,
    value,
    band,
    warning: value !== null && (value < (min ?? -Infinity) || value > (max ?? Infinity)),
  };
}

export const pct = (count: number, total: number) => (total ? (100 * count) / total : null);
export const median = (values: readonly number[]) => quartiles(values).median;

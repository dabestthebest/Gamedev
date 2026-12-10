import { repairItems, validateCommand } from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { queueLabel } from './economyChoices.ts';

export function repairAll(
  state: Readonly<GameState>,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  city: GameState['cities'][number],
) {
  const candidates = repairItems(state, city);
  if (!candidates.length) return;
  const max = ctx.rules.constants.ARCH!.MAX_QUEUE_ITEMS!;
  const repairs = city.queue.filter((item) => item.kind === 'repair');
  const existing = city.queue.filter((item) => item.kind !== 'repair');
  for (const item of candidates) {
    const queued = repairs.findIndex(
      (other) => other.tile === item.tile && other.building === item.building,
    );
    const beforeBuilding =
      item.building === null ? repairs.findIndex((other) => other.tile === item.tile) : -1;
    if (queued >= 0) {
      if (beforeBuilding >= 0 && beforeBuilding < queued) {
        repairs.splice(queued, 1);
        repairs.splice(beforeBuilding, 0, item);
      }
      continue;
    }
    if (repairs.length >= max) continue;
    const next = repairs.slice();
    next.splice(beforeBuilding < 0 ? next.length : beforeBuilding, 0, item);
    const result = validateCommand(
      state,
      {
        type: 'SetQueue',
        civ: city.owner,
        city: city.id,
        items: next,
        repeat: city.repeat,
      },
      ctx,
    );
    if (result.ok) repairs.splice(0, repairs.length, ...next);
  }
  if (!repairs.length) return;
  const items = [...repairs, ...existing];
  const action: Extract<Command, { type: 'SetQueue' }> = {
    type: 'SetQueue',
    civ: city.owner,
    city: city.id,
    items: items.slice(0, max),
    repeat: city.repeat,
  };
  const dropped = items.slice(max).map(queueLabel);
  return {
    action,
    message: dropped.length ? `Repairs queued. Dropped: ${dropped.join(', ')}.` : 'Repairs queued.',
  };
}

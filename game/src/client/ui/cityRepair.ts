import { repairItems } from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { queueLabel } from './economyChoices.ts';

export function repairAll(
  state: Readonly<GameState>,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  city: GameState['cities'][number],
) {
  const repairs = repairItems(state, city);
  if (!repairs.length) return;
  const items = [...repairs, ...city.queue.filter((item) => item.kind !== 'repair')];
  const max = ctx.rules.constants.ARCH!.MAX_QUEUE_ITEMS!;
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

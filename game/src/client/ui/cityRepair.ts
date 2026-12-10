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
  const repairs: typeof candidates = [];
  const existing = city.queue.filter((item) => item.kind !== 'repair');
  const fresh = { ...state, cities: { ...state.cities, [city.id]: { ...city, queue: existing } } };
  for (const item of candidates) {
    const prerequisite = repairs.find(
      (other) => other.tile === item.tile && other.building === null,
    );
    const result = validateCommand(
      fresh,
      {
        type: 'SetQueue',
        civ: city.owner,
        city: city.id,
        items: prerequisite ? [prerequisite, item] : [item],
        repeat: city.repeat,
      },
      ctx,
    );
    if (result.ok) repairs.push(item);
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

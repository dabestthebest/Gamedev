import type { Command, GameEvent } from '#rules/api.ts';

type Operation = NonNullable<Extract<Command, { type: 'SetAIMemory' }>['memory']['operation']>;
type Siege = { civ: number; turn: number; length: number | null; lost: number };

export function siegeTracker() {
  const active = new Map<number, { key: string; city: number; units: Set<number>; entry: Siege }>();
  const sieges: Siege[] = [];
  return {
    sieges,
    observe(civ: number, turn: number, operation: Operation | null) {
      const key =
        operation &&
        JSON.stringify([operation.kind, operation.started, operation.target, operation.targetCity]);
      const previous = active.get(civ);
      if (previous && previous.key !== key) active.delete(civ);
      if (previous && previous.key === key && operation) {
        previous.units = new Set(operation.units);
        return;
      }
      if (
        operation?.stage !== 'siege' ||
        operation.kind === 'supportAlly' ||
        operation.targetCity === null
      )
        return;
      const entry = { civ, turn, length: null, lost: 0 };
      sieges.push(entry);
      active.set(civ, {
        key: key!,
        city: operation.targetCity,
        units: new Set(operation.units),
        entry,
      });
    },
    event(event: GameEvent) {
      if (event.type === 'UnitRemoved' && event.cause === 'killed') {
        const siege = active.get(event.owner);
        if (siege?.entry.length === null && siege.units.delete(event.unit)) siege.entry.lost++;
      } else if (event.type === 'CityTransferred' && event.how === 'captured') {
        const siege = active.get(event.to);
        if (siege?.entry.length === null && siege.city === event.city)
          siege.entry.length = event.turn - siege.entry.turn;
      }
    },
  };
}

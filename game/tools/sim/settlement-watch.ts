import type { GameEvent } from '#rules/api.ts';

export function settlementWatch() {
  const counts = new Map<number, number>();
  const milestones: Record<number, Partial<Record<5 | 7, number>>> = {};
  const mainlandBFoundings: number[] = [];
  function change(civ: number, delta: number, turn: number, majors: number) {
    if (civ >= majors) return;
    const count = (counts.get(civ) ?? 0) + delta;
    counts.set(civ, count);
    if (count === 5 || count === 7) (milestones[civ] ??= {})[count] ??= turn;
  }
  return {
    milestones,
    mainlandBFoundings,
    observe(event: GameEvent, majors: number, onMainlandB: (tile: number) => boolean) {
      switch (event.type) {
        case 'CityFounded':
          change(event.civ, 1, event.turn, majors);
          if (event.civ < majors && onMainlandB(event.tile)) mainlandBFoundings.push(event.turn);
          break;
        case 'CityTransferred':
          change(event.from, -1, event.turn, majors);
          change(event.to, 1, event.turn, majors);
          break;
        case 'CityRemoved':
          change(event.owner, -1, event.turn, majors);
          break;
      }
    },
  };
}

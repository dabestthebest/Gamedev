import type { Ruleset } from '#data/ruleset.ts';
import { cityGarrisoned } from '#rules/api.ts';
import type { GameEvent, GameState } from '#rules/api.ts';

export function captureRetention(rules: Ruleset) {
  const waiting = new Map<number, { civ: number; due: number }>();
  const pending: { id: number; civ: number; due: number; lost: boolean }[] = [];
  const results: { civ: number; held: boolean }[] = [];
  return {
    results,
    event(event: GameEvent) {
      if (event.type !== 'CityTransferred' && event.type !== 'CityRazed') return;
      for (const sample of pending) if (sample.id === event.city) sample.lost = true;
      waiting.delete(event.city);
      if (event.type !== 'CityTransferred' || event.how !== 'captured') return;
      waiting.set(event.city, {
        civ: event.to,
        due: event.turn + rules.constants.BALANCE!.CAPTURE_RETENTION_TURNS!,
      });
    },
    round(state: Readonly<GameState>, turn: number) {
      for (const [id, sample] of waiting) {
        const city = state.cities[id];
        if (city?.captureChoice) continue;
        waiting.delete(id);
        if (
          city?.owner === sample.civ &&
          state.civs[sample.civ]?.kind === 'major' &&
          cityGarrisoned(state, rules, city)
        )
          pending.push({ id, ...sample, lost: false });
      }
      for (let i = pending.length - 1; i >= 0; i--) {
        const sample = pending[i]!;
        if (turn < sample.due) continue;
        results.push({
          civ: sample.civ,
          held: !sample.lost && state.cities[sample.id]?.owner === sample.civ,
        });
        pending.splice(i, 1);
      }
    },
  };
}

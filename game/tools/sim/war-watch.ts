import type { createContext, GameEvent } from '#rules/api.ts';

export const lootYields = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;
type Loot = Extract<GameEvent, { type: 'Pillaged' }>['loot'];
type WarWatch = {
  kind: 'Major' | 'City-state';
  pair: string;
  turn: number;
  pillages: number;
  loot: Loot;
  traderPlunders: number;
};

export const warWatchLabel = ({ kind, pair, turn }: WarWatch) =>
  `${kind} war ${pair} from T${turn}`;

export function warWatch() {
  const wars: WarWatch[] = [];
  const records = new WeakMap<object, WarWatch>();
  const observe: NonNullable<ReturnType<typeof createContext>['observeWar']> = (
    state,
    a,
    b,
    event,
  ) => {
    const low = Math.min(a, b);
    const high = Math.max(a, b);
    const active = state.diplomacy.pairs[`${low}:${high}`]?.war;
    if (!active) return;
    if (event.kind === 'started') {
      const aKind = state.civs[a]?.kind;
      const bKind = state.civs[b]?.kind;
      if (aKind !== 'major' && bKind !== 'major') return;
      const other = aKind === 'major' ? bKind : aKind;
      if (other !== 'major' && other !== 'cityState') return;
      const war: WarWatch = {
        kind: other === 'major' ? 'Major' : 'City-state',
        pair: `${low}/${high}`,
        turn: active.since,
        pillages: 0,
        loot: { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
        traderPlunders: 0,
      };
      wars.push(war);
      records.set(active, war);
      return;
    }
    const war = records.get(active);
    if (!war) return;
    if (event.kind === 'pillaged') {
      war.pillages++;
      for (const yieldId of lootYields) war.loot[yieldId] += event.loot[yieldId];
    } else if (war.kind === 'City-state') war.traderPlunders++;
  };
  return { observe, wars };
}

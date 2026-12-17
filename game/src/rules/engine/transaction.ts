import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';
import type { EmitScope, EngineSystem, EventPayload, Reaction, RulesContext } from './types.ts';

const SETTLE_ORDER = ['movement', 'cities', 'visibility', 'diplomacy'] as const;

interface Pending {
  event: GameEvent;
  scope: EmitScope;
  depth: number;
}

export function createDerivedCache() {
  return { rev: 0, visible: new Map<CivId, Set<number>>() };
}

export function createContext<R>(
  rules: R,
  options: RulesContext['options'] = { checkInvariants: false, allowDebug: false },
): RulesContext<R> {
  function outside(): never {
    throw new Error('Events and relocation requests require a rules transaction');
  }
  return {
    rules,
    options,
    cache: createDerivedCache(),
    emit: outside,
    requestRelocation: outside,
    itemGate: () => null,
  };
}

export function transact<R>(
  state: GameState,
  ctx: RulesContext<R>,
  systems: readonly EngineSystem<R>[],
  run: (ctx: RulesContext<R>) => void,
  {
    logged,
    depthMax,
    deliver,
  }: { logged: ReadonlySet<GameEvent['type']>; depthMax: number; deliver: boolean },
): GameEvent[] {
  const pending: Pending[] = [];
  const relocate = new Set<CivId>();
  const before = new Map(Array.from(ctx.cache.visible, ([id, tiles]) => [id, new Set(tiles)]));
  const ordered = [...systems].sort((a, b) => a.order - b.order);
  let depth = 0;
  let cursor = 0;
  const transaction: RulesContext<R> = {
    ...ctx,
    flushReactions: drain,
    emit(payload: EventPayload, scope: EmitScope) {
      pending.push({
        event: {
          ...payload,
          seq: deliver ? state.log.nextSeq++ : -1,
          turn: state.meta.turn,
          seenBy: [],
        } as GameEvent,
        scope: { ...scope, tiles: [...scope.tiles], civs: [...scope.civs] },
        depth,
      });
    },
    requestRelocation(civs) {
      for (const civ of civs) relocate.add(civ);
    },
  };
  function mutate(fn: () => void) {
    ctx.cache.rev++;
    try {
      fn();
    } finally {
      ctx.cache.rev++;
    }
  }
  function drain() {
    while (cursor < pending.length) {
      const item = pending[cursor++]!;
      if (item.depth > depthMax) throw new Error('Reaction depth exceeded');
      depth = item.depth + 1;
      for (const system of ordered) {
        const reaction = system.reactions[item.event.type] as Reaction<GameEvent, R> | undefined;
        if (reaction) mutate(() => reaction(state, item.event, transaction));
      }
    }
    depth = 0;
  }
  mutate(() => run(transaction));
  drain();
  let settled = false;
  for (let i = 0; i < depthMax; i++) {
    const pass = { relocate: [...relocate].sort((a, b) => a - b) };
    relocate.clear();
    const start = pending.length;
    for (const id of SETTLE_ORDER) {
      const hook = ordered.find((system) => system.id === id)?.settle;
      if (hook) {
        mutate(() => hook(state, transaction, pass));
        drain();
      }
    }
    if (pending.length === start && !relocate.size) {
      settled = true;
      break;
    }
  }
  if (!settled) throw new Error('Settle pass limit exceeded');
  if (!deliver) return [];
  const majors = state.civs
    .filter((civ) => civ.kind === 'major')
    .map(({ id }) => id)
    .sort((a, b) => a - b);
  return pending.map(({ event, scope }) => {
    event.seenBy = majors.filter(
      (id) =>
        scope.global ||
        scope.civs.includes(id) ||
        scope.tiles.some(
          (tile) => before.get(id)?.has(tile) || ctx.cache.visible.get(id)?.has(tile),
        ),
    );
    if (logged.has(event.type)) state.log.entries.push(event);
    return event;
  });
}

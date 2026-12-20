import type { TileIndex } from '#core/types.ts';
import type {
  Command,
  CommandOf,
  CommandType,
  GameEvent,
  GameState,
  SystemId,
} from '#rules/_generated/registry.ts';
import type { ActiveEffect, EffectTarget } from '#rules/effects/types.ts';
import type { CityId, CivId, I18nKey } from '#rules/state/ids.ts';
import type { QueueItem } from '#rules/state/types.ts';
import type { InvariantError } from '#rules/state/invariants.ts';

export type Refusal = {
  ok: false;
  reason: I18nKey;
  params: Record<string, string | number | null>;
};
export type Validation = { ok: true } | Refusal;
export type ItemGateMode = 'queue' | 'purchase' | 'complete';
export type ItemGate<R = unknown> = (
  state: Readonly<GameState>,
  ctx: RulesContext<R>,
  city: CityId,
  item: QueueItem,
  mode: ItemGateMode,
) => Refusal | 'blocked' | null;
export type ApplyResult = { ok: true; events: GameEvent[] } | Refusal;
export type EventPayload = {
  [K in GameEvent['type']]: Omit<Extract<GameEvent, { type: K }>, 'seq' | 'turn' | 'seenBy'>;
}[GameEvent['type']];
export interface EmitScope {
  tiles: TileIndex[];
  civs: CivId[];
  global: boolean;
}

export interface DerivedCache {
  rev: number;
  visible: Map<CivId, Set<TileIndex>>;
}
export interface RulesContext<R = unknown> {
  readonly rules: R;
  observeRoundTiming?(phase: 'start' | 'end'): void;
  observeRevolt?(civ: CivId, religionTipped: boolean): void;
  observeDenouncement?(civ: CivId, origin: 'hostile' | 'attitudeDrop' | 'plannedWar'): void;
  observeForcedWhitePeace?(a: CivId, b: CivId): void;
  observeNamedEureka?(fallback: boolean): void;
  observeProduction?(
    state: Readonly<GameState>,
    civ: CivId,
    source: 'chop' | 'harvest' | 'other',
    amount: number,
  ): void;
  observeFaithIncome?(state: Readonly<GameState>, civ: CivId, income: number): void;
  observeReligiousPurchase?(kind: 'unitReligious' | 'inquisition', atFloor: boolean): void;
  observeEnvoyPlacement?(
    state: Readonly<GameState>,
    civ: CivId,
    cityState: CivId,
    before: number,
    after: number,
  ): void;
  observeWar?(
    state: Readonly<GameState>,
    a: CivId,
    b: CivId,
    observation:
      | { kind: 'started' | 'traderPlundered' }
      | { kind: 'pillaged'; loot: Extract<GameEvent, { type: 'Pillaged' }>['loot'] },
  ): void;
  observeSiteProgress?(
    civ: CivId,
    kind: 'district' | 'wonder',
    source: 'chop' | 'harvest' | 'other',
    amount: number,
  ): void;
  providedEffects?(
    state: Readonly<GameState>,
    ctx: RulesContext<R>,
    target: EffectTarget,
  ): readonly ActiveEffect[];
  itemGate(
    state: Readonly<GameState>,
    ctx: RulesContext<R>,
    city: CityId,
    item: QueueItem,
    mode: ItemGateMode,
  ): Refusal | 'blocked' | null;
  readonly roundStep?: number;
  readonly cache: DerivedCache;
  readonly options: {
    checkInvariants: boolean;
    allowDebug: boolean;
    autoplayCiv?: CivId | undefined;
  };
  emit(payload: EventPayload, scope: EmitScope): void;
  flushReactions?(): void;
  requestRelocation(civs: readonly CivId[]): void;
}

export interface CommandHandler<C extends Command = Command, R = unknown> {
  validate(state: Readonly<GameState>, cmd: C, ctx: RulesContext<R>): Validation;
  apply(state: GameState, cmd: C, ctx: RulesContext<R>): void;
  legal(state: Readonly<GameState>, civ: CivId, ctx: RulesContext<R>): C[];
}
export type Reaction<E extends GameEvent = GameEvent, R = unknown> = (
  state: GameState,
  event: E,
  ctx: RulesContext<R>,
) => void;
export interface SettlePass {
  relocate: CivId[];
}
export type SettleHook<R = unknown> = (
  state: GameState,
  ctx: RulesContext<R>,
  pass: SettlePass,
) => void;
export interface EngineSystem<R = unknown> {
  id: SystemId;
  order: number;
  commands: { [K in CommandType]?: CommandHandler<CommandOf<K>, R> };
  reactions: { [K in GameEvent['type']]?: Reaction<Extract<GameEvent, { type: K }>, R> };
  settle: SettleHook<R> | null;
  invariants: readonly ((state: Readonly<GameState>, ctx: RulesContext<R>) => InvariantError[])[];
}

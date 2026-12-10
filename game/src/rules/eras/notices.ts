import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { eraTurnsLeft, projectedAge } from './selectors.ts';

type NoticeEvent = Extract<
  GameEvent,
  {
    type:
      | 'WorldEraCountdown'
      | 'AgeStarted'
      | 'DedicationChoiceRequired'
      | 'CivEraEntered'
      | 'MomentEarned';
  }
>;

type EraEventNotice =
  | {
      kind:
        | 'eraCountdown'
        | 'newEraOrAge'
        | 'rivalAge'
        | 'dedication'
        | 'civEra'
        | 'rivalEraEntered'
        | 'rivalFirst';
      class: 'A' | 'B' | 'I' | 'L';
      key: string;
      event: NoticeEvent;
      params?: Record<string, number | string | null>;
    }
  | {
      kind: 'moment';
      class: 'I';
      key: 'ERA_NOTIFY_MOMENT';
      turn: number;
      moments: GameState['history']['moments'];
      total: number;
    };

export function eraTurnNotices(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const turns = eraTurnsLeft(state, ctx);
  const data = state.eras.civs[civ];
  if (!data || !state.civs[civ]?.isHuman || turns === null || turns <= 0) return [];
  const dark = data.darkBelow === null ? 0 : data.darkBelow - data.score;
  const golden = data.goldenAt === null ? 0 : data.goldenAt - data.score;
  const warning =
    dark > 0
      ? { key: 'ERA_WARN_DARK', n: dark }
      : golden > 0 && golden <= (ctx.rules.constants.ERA?.ERA_WARN_MARGIN ?? 3)
        ? { key: 'ERA_WARN_GOLDEN', n: golden, age: data.age === 'dark' ? 'heroic' : 'golden' }
        : null;
  return [
    ...(warning
      ? [{ kind: 'eraNearThreshold', class: 'important', turns, ...warning } as const]
      : []),
    ...(turns === 1
      ? [
          {
            kind: 'eraLastTurn',
            class: 'I',
            key: 'ERA_NOTIFY_LAST_TURN',
            era: state.eras.world,
          } as const,
        ]
      : []),
  ];
}

export function eraEventNotices(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: CivId,
  events: readonly GameEvent[],
) {
  const groupedTurns = new Set<number>();
  return events
    .filter(({ seenBy }) => seenBy.includes(viewer))
    .flatMap((event): EraEventNotice[] => {
      const own = 'civ' in event && event.civ === viewer;
      switch (event.type) {
        case 'WorldEraCountdown': {
          const data = state.eras.civs[viewer];
          return [
            {
              kind: 'eraCountdown',
              class: 'A',
              key: 'ERA_NOTIFY_COUNTDOWN',
              event,
              params: {
                era: event.era,
                n: event.startsTurn - state.meta.turn,
                score: data?.score ?? 0,
                age: projectedAge(state, ctx, viewer),
                dark: data?.darkBelow ?? null,
                golden: data?.goldenAt ?? null,
              },
            },
          ];
        }
        case 'AgeStarted': {
          if (!own) return [{ kind: 'rivalAge', class: 'L', key: 'ERA_LOG_RIVAL_AGE', event }];
          const record = state.eras.civs[viewer]?.ages.find(({ era }) => era === event.era);
          return [
            {
              kind: 'newEraOrAge',
              class: 'A',
              key: 'ERA_NOTIFY_STARTED',
              event,
              params: {
                era: event.era,
                age: event.age,
                score: record?.score ?? null,
                dark: record?.darkBelow ?? null,
                golden: record?.goldenAt ?? null,
              },
            },
          ];
        }
        case 'DedicationChoiceRequired':
          return own
            ? [{ kind: 'dedication', class: 'B', key: 'ERA_BLOCKER_DEDICATION', event }]
            : [];
        case 'CivEraEntered':
          return [
            own
              ? { kind: 'civEra', class: 'I', key: 'ERA_NOTIFY_CIV_ERA', event }
              : { kind: 'rivalEraEntered', class: 'L', key: 'ERA_LOG_RIVAL_ERA', event },
          ];
        case 'MomentEarned': {
          if (!own)
            return ctx.rules.records[event.moment]?.limit === 'first'
              ? [{ kind: 'rivalFirst', class: 'L', key: 'ERA_LOG_RIVAL_FIRST', event }]
              : [];
          if (groupedTurns.has(event.turn)) return [];
          groupedTurns.add(event.turn);
          const moments = state.history.moments.filter(
            ({ civ, turn }) => civ === viewer && turn === event.turn,
          );
          return [
            {
              kind: 'moment',
              class: 'I',
              key: 'ERA_NOTIFY_MOMENT',
              turn: event.turn,
              moments,
              total: moments.reduce((sum, { score }) => sum + score, 0),
            },
          ];
        }
        default:
          return [];
      }
    });
}

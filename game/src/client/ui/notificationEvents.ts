import type { GameEvent, GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { classifyNotificationEvents } from './notificationClassification.ts';
import type { ClassifiedNotice, NotificationKind } from './notificationClassification.ts';

export type { NotificationTarget } from './notificationClassification.ts';
export type NotificationLevel = 'popup' | 'toast' | 'log' | 'off';

export const kinds = {
  warDeclaredOnYou: ['Declarations of war against you', 'A!', 'declarations of war'],
  cityAttacked: ['Your city attacked', 'A!'],
  enemyNearCity: ['Enemy near your city', 'A!', 'enemy units near your cities'],
  campSpotted: ['Barbarian camps spotted', 'A'],
  routeEnded: ['Trade route losses', 'A', 'trade routes ended'],
  dealEndsSoon: ['Agreements ending soon', 'A'],
  deliveryMissed: ['Missed deliveries', 'A'],
  cityGrew: ['City growth', 'I', 'cities grew'],
  eraLastTurn: ['Last turn of the era', 'I'],
  gpClassClosed: ['Great Person classes closed', 'I'],
  postEstablished: ['Trading posts and plunder', 'I', 'trade events'],
  civEagleCaptives: ['Eagle Warrior captives', 'I'],
  inquisitionReady: ['Inquisitions ready', 'I'],
  routeStarted: ['Trade route changes', 'L', 'trade route changes'],
} as const satisfies Record<NotificationKind, readonly [string, 'A!' | 'A' | 'I' | 'L', string?]>;

type Kind = keyof typeof kinds;
export type NotificationLevels = Partial<Record<Kind, NotificationLevel>>;
export type NotificationEntry = Omit<ClassifiedNotice, 'kind' | 'escalated'> & {
  kind: Kind;
  level: Exclude<NotificationLevel, 'off'>;
  sound: boolean;
  urgent: boolean;
};

export function notificationLevel(
  kind: Kind,
  levels: NotificationLevels,
  alert = false,
): NotificationLevel {
  const cls = kinds[kind][1];
  const fallback = cls === 'L' ? 'log' : cls === 'I' && !alert ? 'toast' : 'popup';
  const requested = levels[kind] ?? fallback;
  if (kind === 'routeStarted' && requested !== 'off') return 'log';
  return cls === 'A!' && (requested === 'log' || requested === 'off') ? 'toast' : requested;
}

export function notificationEvents(
  events: readonly GameEvent[],
  state: Readonly<GameState>,
  human: number,
  cityName: (city: GameState['cities'][number]) => string,
  levels: NotificationLevels = {},
  ctx?: ReturnType<typeof createContext<Ruleset>>,
  options?: Parameters<typeof classifyNotificationEvents>[5],
): NotificationEntry[] {
  return classifyNotificationEvents(events, state, human, cityName, ctx, options).flatMap(
    ({ kind, escalated, ...notice }) => {
      const level = notificationLevel(kind, levels, escalated);
      if (level === 'off') return [];
      const cls = kinds[kind][1];
      return [
        { ...notice, kind, level, sound: cls.startsWith('A') || !!escalated, urgent: cls === 'A!' },
      ];
    },
  );
}

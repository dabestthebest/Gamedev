import type { GameEvent, GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { classifyNotificationEvents } from './notificationClassification.ts';
import type { ClassifiedNotice, NotificationKind } from './notificationClassification.ts';

export type { NotificationTarget } from './notificationClassification.ts';
export type NotificationLevel = 'popup' | 'toast' | 'log' | 'off';

export const kinds = {
  warDeclaredOnYou: ['Declarations of war against you', 'A!', 'declarations of war'],
  warJoined: ['Wars joined', 'A'],
  cityAttacked: ['Your city attacked', 'A!'],
  enemyNearCity: ['Enemy near your city', 'A!', 'enemy units near your cities'],
  cityLost: ['Cities lost', 'A!'],
  cityGained: ['Cities gained', 'A'],
  cityRevolted: ['City revolts', 'A'],
  loyaltyWarning: ['Loyalty warnings', 'A'],
  victoryWarning: ['Victory warnings', 'A!'],
  wonderRace: ['Wonder races', 'A'],
  wonderLost: ['Wonders lost', 'A'],
  unitLost: ['Units lost', 'A'],
  wallsDestroyed: ['Walls destroyed', 'A'],
  citySacked: ['Cities sacked', 'A'],
  pillagedOwn: ['Pillaging', 'A'],
  sourceLost: ['Resource sources lost', 'A'],
  barbarianApproaching: ['Barbarians approaching', 'A'],
  campSpotted: ['Barbarian camps spotted', 'A'],
  troopsMassing: ['Troops massing', 'A'],
  denounced: ['Denunciations', 'A'],
  capitalMoved: ['Capital moved', 'A'],
  shortfall: ['Treasury shortfalls', 'A'],
  resourceShortage: ['Strategic resource shortages', 'A'],
  cityStarved: ['City starvation', 'A'],
  routeEnded: ['Trade route losses', 'A', 'trade routes ended'],
  religionFounded: ['Religions founded', 'A'],
  cityConverted: ['City conversions', 'A'],
  newEraOrAge: ['New era or age', 'A'],
  eraCountdown: ['Era countdown', 'A'],
  greatPersonAvailable: ['Great People available', 'A'],
  questResult: ['Quest results', 'A'],
  suzerainLost: ['Suzerainty lost', 'A'],
  civEliminated: ['Civilizations eliminated', 'A'],
  dealEndsSoon: ['Agreements ending soon', 'A'],
  dealEnded: ['Deals ended', 'I'],
  deliveryMissed: ['Missed deliveries', 'A'],
  cityGrew: ['City growth', 'I', 'cities grew'],
  itemProduced: ['Items produced', 'I'],
  cityFounded: ['Cities founded', 'I'],
  techResearched: ['Research completed', 'I'],
  eureka: ['Eurekas', 'I'],
  civEra: ['Civilization era advances', 'I'],
  eraLastTurn: ['Last turn of the era', 'I'],
  moment: ['Historic moments', 'I'],
  policyAffordable: ['Policies affordable', 'I'],
  policyTree: ['Policy trees completed', 'I'],
  districtDone: ['District and building work', 'I'],
  wonderCompleted: ['Wonders completed', 'I'],
  greatPersonRecruited: ['Great People news', 'I'],
  gpClassClosed: ['Great Person classes closed', 'I'],
  greatWork: ['Great Works created', 'I'],
  pantheonFounded: ['Religion news', 'I'],
  postEstablished: ['Trading posts and plunder', 'I', 'trade events'],
  levy: ['Military levies', 'I'],
  cityStateNews: ['City-state news', 'I'],
  diplomacyNews: ['Diplomatic news', 'I'],
  attitudeChanged: ['Attitude changes', 'I'],
  discovery: ['Discoveries', 'I'],
  civEagleCaptives: ['Eagle Warrior captives', 'I'],
  promotionAvailable: ['Promotions available', 'I'],
  unitUpgraded: ['Units upgraded', 'I'],
  unitWoke: ['Units awaiting orders', 'I'],
  automationIdle: ['Idle automated units', 'I'],
  freeCityJoined: ['Free Cities joined', 'I'],
  inquisitionReady: ['Inquisitions ready', 'I'],
  routeStarted: ['Trade route changes', 'L', 'trade route changes'],
  tileClaimed: ['Tiles claimed', 'L', 'tiles claimed'],
  rivalAge: ['Rival ages', 'L'],
  rivalEraEntered: ['Rival eras', 'L'],
  worldNews: ['World news', 'L'],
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

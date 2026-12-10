import type { GameEvent, GameState } from '#rules/api.ts';
import { empireName } from './empireContent.ts';
import { formatNum } from './num.tsx';

export type NotificationLevel = 'popup' | 'toast' | 'log' | 'off';

const kinds = {
  warDeclaredOnYou: { level: 'popup', sound: true, urgent: true, floor: true },
  routeEnded: { level: 'popup', sound: true, urgent: false, floor: false },
  cityGrew: { level: 'toast', sound: false, urgent: false, floor: false },
  postEstablished: { level: 'toast', sound: false, urgent: false, floor: false },
  routeStarted: { level: 'log', sound: false, urgent: false, floor: false },
} as const;

type Kind = keyof typeof kinds;
export type NotificationLevels = Partial<Record<Kind, NotificationLevel>>;
export type NotificationTarget = { screen: 'leader' | 'city'; id: number } | { screen: 'trade' };
export type NotificationEntry = {
  seq: number;
  turn: number;
  kind: Kind;
  group: string;
  text: string;
  target: NotificationTarget;
  level: Exclude<NotificationLevel, 'off'>;
  sound: boolean;
  urgent: boolean;
};

export function notificationLevel(kind: Kind, levels: NotificationLevels): NotificationLevel {
  const { level: fallback, floor } = kinds[kind];
  const requested = levels[kind] ?? fallback;
  if (kind === 'routeStarted' && requested !== 'off') return 'log';
  return floor && (requested === 'log' || requested === 'off') ? 'toast' : requested;
}

export function notificationEvents(
  events: readonly GameEvent[],
  state: Readonly<GameState>,
  human: number,
  cityName: (city: GameState['cities'][number]) => string,
  levels: NotificationLevels = {},
) {
  const entries: NotificationEntry[] = [];
  const city = (id: number) => (state.cities[id] ? cityName(state.cities[id]) : 'Unknown city');
  const civ = (id: number | null) => {
    if (id === null) return 'an unknown civilization';
    const seat = state.civs[id];
    const known =
      state.diplomacy.pairs[`${Math.min(human, id)}:${Math.max(human, id)}`]?.met != null;
    if (!known && id !== human) return 'an unmet civilization';
    return seat?.civType ? empireName(seat.civType) : 'an unknown civilization';
  };
  const trade = { screen: 'trade' } as const;
  for (const [index, event] of events.entries()) {
    if (!event.seenBy.includes(human)) continue;
    const { seq, turn } = event;
    function add(kind: Kind, text: string, target: NotificationTarget, group = '') {
      const { sound, urgent } = kinds[kind];
      const level = notificationLevel(kind, levels);
      if (level !== 'off')
        entries.push({ seq, turn, kind, group, text, target, level, sound, urgent });
    }
    switch (event.type) {
      case 'WarDeclared':
        if (event.target === human) {
          const name = civ(event.aggressor);
          add(
            'warDeclaredOnYou',
            `${name[0]!.toUpperCase()}${name.slice(1)} declared war on you`,
            { screen: 'leader', id: event.aggressor },
            String(event.aggressor),
          );
        }
        break;
      case 'CityGrew':
        if (cityOwnerAt(index, event.city) === human)
          add('cityGrew', `${city(event.city)} grew to ${event.population}`, {
            screen: 'city',
            id: event.city,
          });
        break;
      case 'TradeRouteStarted':
        if (event.owner === human)
          add(
            'routeStarted',
            `Trade route started: ${city(event.origin)} to ${city(event.destination)}`,
            trade,
          );
        break;
      case 'TradeRouteChanged':
        add('routeStarted', `Trade route changed to ${city(event.destination)}`, trade);
        break;
      case 'TradeRouteEnded': {
        if (event.owner !== human || event.cause === 'eliminated') break;
        const route = `Trade route ${city(event.origin)} to ${city(event.destination)}`;
        if (event.cause === 'changed') {
          add('routeStarted', `${route} cancelled`, trade);
          break;
        }
        const other = civ(event.otherCiv);
        const reason =
          event.cause === 'war'
            ? `war with ${other}`
            : event.cause === 'cityLost'
              ? event.otherCiv === human
                ? 'the city is now yours'
                : event.otherCiv === null
                  ? 'path lost'
                  : `city lost to ${other}`
              : event.otherCiv === null
                ? 'its Trader was lost'
                : `Trader plundered by ${other}`;
        add('routeEnded', `${route} ended: ${reason}`, trade);
        break;
      }
      case 'TradingPostEstablished':
        if (event.civ === human)
          add('postEstablished', `Trading post established in ${city(event.city)}`, trade);
        break;
      case 'TraderPlundered':
        if (event.owner === human) add('routeEnded', `Trader plundered by ${civ(event.by)}`, trade);
        if (event.by === human)
          add(
            'postEstablished',
            `You plundered a Trader: +${formatNum('T10', event.gold)} gold`,
            trade,
          );
        break;
    }
  }
  return entries;

  function cityOwnerAt(index: number, id: number) {
    for (let i = index + 1; i < events.length; i++) {
      const event = events[i];
      if (event?.type === 'CityTransferred' && event.city === id) return event.from;
      if (event?.type === 'CityRemoved' && event.city === id) return event.owner;
    }
    return state.cities[id]?.owner;
  }
}

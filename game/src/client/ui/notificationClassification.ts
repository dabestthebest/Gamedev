import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { atWar, greatPeopleDashboard, isMet, reportDeals, unitSlot } from '#rules/api.ts';
import type { GameEvent, GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { empireName } from './empireContent.ts';

export type NotificationKind =
  | 'warDeclaredOnYou'
  | 'cityAttacked'
  | 'enemyNearCity'
  | 'campSpotted'
  | 'routeEnded'
  | 'dealEndsSoon'
  | 'deliveryMissed'
  | 'cityGrew'
  | 'eraLastTurn'
  | 'gpClassClosed'
  | 'postEstablished'
  | 'civEagleCaptives'
  | 'inquisitionReady'
  | 'routeStarted';
type Kind = NotificationKind;
export type NotificationTarget =
  | { screen: 'leader'; id: number }
  | { screen: 'city'; id: number; tab?: 'Production' | 'Loyalty' }
  | { screen: 'tile'; tile: number }
  | { screen: 'unit'; id: number; tile: number }
  | { screen: 'reports'; tab: 'Gold' | 'Resources' }
  | {
      screen:
        | 'trade'
        | 'religion'
        | 'eras'
        | 'greatPeople'
        | 'cityStates'
        | 'victory'
        | 'techTree'
        | 'policies'
        | 'none';
    };
export type ClassifiedNotice = {
  seq: number;
  turn: number;
  kind: Kind;
  group: string;
  text: string;
  target: NotificationTarget;
  escalated?: true;
  once?: string;
};

const attackRadius = 2;

export function classifyNotificationEvents(
  events: readonly GameEvent[],
  state: Readonly<GameState>,
  human: number,
  cityName: (city: GameState['cities'][number]) => string,
  ctx?: ReturnType<typeof createContext<Ruleset>>,
  options: {
    checks?: boolean;
    history?: boolean;
    standing?: boolean;
    expired?: ReadonlySet<number>;
  } = {},
) {
  const entries: ClassifiedNotice[] = [];
  const city = (id: number) => (state.cities[id] ? cityName(state.cities[id]) : 'Unknown city');
  const civ = (id: number | null) => {
    if (id === null) return 'an unknown civilization';
    const seat = state.civs[id];
    if (id !== human && !isMet(state, human, id)) return 'an unmet civilization';
    return seat?.civType ? empireName(seat.civType) : 'an unknown civilization';
  };
  const trade = { screen: 'trade' } as const;
  const era = { screen: 'eras' } as const;
  const ownCities = Object.values(state.cities).filter(({ owner }) => owner === human);
  const met = (id: number) => id === human || isMet(state, human, id);
  const pair = (id: number) =>
    state.diplomacy.pairs[`${Math.min(human, id)}:${Math.max(human, id)}`];
  const leader = (id: number): NotificationTarget =>
    met(id) ? { screen: 'leader', id } : { screen: 'none' };
  const cityTarget = (id: number, tab?: 'Production' | 'Loyalty'): NotificationTarget => ({
    screen: 'city',
    id,
    ...(tab ? { tab } : {}),
  });
  const tileTarget = (tile: number): NotificationTarget => ({ screen: 'tile', tile });
  const unitTarget = (id: number): NotificationTarget => ({
    screen: 'unit',
    id,
    tile: state.units[id]?.tile ?? -1,
  });
  const distance = (a: number, b: number) =>
    hexDistance(toAxial(tileOffset(a, state.map.width)), toAxial(tileOffset(b, state.map.width)));
  const seen = new Set<string>();
  const gpClass = (id: string) => String(ctx?.rules.records[id]?.class ?? id);
  const closingRecruit = new Map<string, number>();
  let ownProphet = false;
  if (ctx)
    for (const event of events) {
      if (event.type !== 'GreatPersonRecruited') continue;
      const cls = gpClass(event.person);
      if (cls === 'gp.great_prophet') {
        if (ownProphet) continue;
        ownProphet = event.civ === human;
      }
      closingRecruit.set(cls, event.seq);
    }
  let people: ReturnType<typeof greatPeopleDashboard> | undefined;
  function emit(
    seq: number,
    turn: number,
    kind: Kind,
    text: string,
    target: NotificationTarget,
    group = '',
    once?: string,
    alert = false,
  ) {
    if (once && seen.has(once)) return;
    if (once) seen.add(once);
    entries.push({
      seq,
      turn,
      kind,
      group,
      text,
      target,
      ...(alert ? { escalated: true } : {}),
      ...(once ? { once } : {}),
    });
  }
  for (const [index, event] of events.entries()) {
    const { seq, turn } = event;
    function add(
      kind: Kind,
      text: string,
      target: NotificationTarget,
      group = '',
      once?: string,
      alert = false,
    ) {
      emit(seq, turn, kind, text, target, group, once, alert);
    }
    if (event.type === 'GreatPersonRecruited' && ctx) {
      const cls = gpClass(event.person);
      people ??= greatPeopleDashboard(state, ctx, human);
      if (
        closingRecruit.get(cls) === seq &&
        people.rows.some((row) => row.cls === cls && row.closed)
      )
        add(
          'gpClassClosed',
          `${empireName(cls)}: none left for you; their points become faith`,
          { screen: 'greatPeople' },
          cls,
          `gp:${cls}`,
        );
    }
    if (event.type === 'CampAlerted') {
      if (event.civ === human) add('campSpotted', 'Barbarian camp spotted', tileTarget(event.tile));
      continue;
    }
    if (!event.seenBy.includes(human)) continue;
    switch (event.type) {
      case 'UnitMoved': {
        const tile = event.path.at(-1);
        if (!ctx || tile === undefined || !atWar(state, human, event.owner)) break;
        const type = state.units[event.unit]?.type;
        if (!type) break;
        const slot = unitSlot(ctx.rules, type);
        if (slot !== 'military' && slot !== 'ship') break;
        const nearest = ownCities
          .map((c) => ({ c, d: distance(c.tile, tile) }))
          .sort((a, b) => a.d - b.d || a.c.id - b.c.id)[0];
        if (nearest && (nearest.d <= attackRadius || state.map.tiles[tile]?.owner === human))
          add(
            'enemyNearCity',
            `Enemy ${empireName(type)} near ${cityName(nearest.c)}`,
            tileTarget(tile),
            '',
            `enemy:${turn}:${event.unit}`,
          );
        break;
      }
      case 'CombatResolved': {
        const { defender: d, attacker: a } = event;
        const id =
          d.kind === 'city'
            ? d.id
            : d.kind === 'district' && state.districts.byTile[d.tile]?.type === 'dist.encampment'
              ? state.districts.byTile[d.tile]?.city
              : undefined;
        const war = pair(a.civ)?.war;
        if (d.civ === human && a.civ !== human && id !== undefined)
          add(
            'cityAttacked',
            `${city(id)} was attacked`,
            cityTarget(id),
            String(id),
            `attack:${id}:${a.civ}:${war && turn >= war.since ? war.since : 'past'}`,
          );
        break;
      }
      case 'DistrictCaptured': {
        const site = state.districts.byTile[event.tile];
        if (
          site?.type === 'dist.encampment' &&
          cityOwnerAt(index, site.city) === human &&
          event.by !== human
        )
          add(
            'cityAttacked',
            `${city(site.city)} lost its Encampment`,
            cityTarget(site.city),
            String(site.city),
          );
        break;
      }
      case 'CampCreated':
        add('campSpotted', 'Barbarian camp spotted', tileTarget(event.tile));
        break;
      case 'UnitCreated':
        if (event.owner !== human) break;
        if (
          event.cause === 'ability' &&
          event.unitType === 'unit.builder' &&
          events.some(
            (e) =>
              e.type === 'CombatResolved' &&
              e.seenBy.includes(human) &&
              [e.attacker, e.defender].some(
                (u) => u.civ === human && !u.killed && u.unitType === 'unit.eagle_warrior',
              ),
          )
        )
          add(
            'civEagleCaptives',
            'Your Eagle Warrior took captives: a Builder joins you',
            unitTarget(event.unit),
          );
        break;
      case 'TurnStarted':
        if (!options.history && turn === state.meta.turn && state.meta.activeCiv === human)
          checks(seq, turn);
        else if (options.history && turn < state.meta.turn) inquisitionChecks(seq, turn, index);
        break;
      case 'WarDeclared':
        if (event.target === human) {
          const name = civ(event.aggressor);
          add(
            'warDeclaredOnYou',
            `${name[0]!.toUpperCase()}${name.slice(1)} declared war on you`,
            leader(event.aggressor),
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
        if (
          state.trade.routes[event.route]?.owner === human ||
          events.some(
            (e) =>
              e.seenBy.includes(human) &&
              (e.type === 'TradeRouteStarted' || e.type === 'TradeRouteEnded') &&
              e.route === event.route &&
              e.owner === human,
          )
        )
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
          add('postEstablished', `You plundered a Trader: +${event.gold / 10} gold`, trade);
        break;
    }
  }
  if (options.checks) checks(state.meta.turn * -1, state.meta.turn);
  return entries;

  function inquisitionChecks(seq: number, turn: number, historyIndex?: number) {
    const cooldown = ctx?.rules.constants.REL?.INQUISITION_COOLDOWN_TURNS;
    if (cooldown === undefined) return;
    for (const launch of state.log.entries) {
      if (
        launch.type !== 'InquisitionLaunched' ||
        launch.turn !== turn - cooldown ||
        launch.civ !== human ||
        !launch.seenBy.includes(human)
      )
        continue;
      const id = launch.city;
      if (
        historyIndex === undefined
          ? state.cities[id]?.owner !== human ||
            state.religion.cities[id]?.inquisitionReadyTurn !== null
          : cityOwnerAt(historyIndex, id) !== human
      )
        continue;
      emit(
        seq,
        turn,
        'inquisitionReady',
        `${city(id)} can launch an inquisition`,
        cityTarget(id),
        String(id),
        `check:${turn}:inquisitionReady:${id}`,
      );
    }
  }

  function checks(seq: number, turn: number) {
    const add = (kind: Kind, text: string, target: NotificationTarget, group = '') =>
      emit(seq, turn, kind, text, target, group, `check:${turn}:${kind}:${group}`);
    if (state.eras.countdown?.startsTurn === turn + 1)
      add('eraLastTurn', 'Last turn of this era', era);
    inquisitionChecks(seq, turn);
    for (const deal of reportDeals(state, human)) {
      const other = deal.a === human ? deal.b : deal.a;
      if (deal.end === turn + 1)
        add(
          'dealEndsSoon',
          `Deal with ${civ(other)} ends next turn`,
          leader(other),
          String(deal.id),
        );
      if (Object.values(deal.missingTurns).some((turns) => turns >= 1))
        add(
          'deliveryMissed',
          `Missed delivery in deal with ${civ(other)}`,
          leader(other),
          String(deal.id),
        );
    }
    for (const { id } of state.civs) {
      if (id === human) continue;
      const p = pair(id);
      if (
        p &&
        [
          p.friendship?.until,
          p.defensivePact?.until,
          p.alliance?.endsTurn,
          p.peaceTreatyUntil,
        ].includes(turn + 1)
      )
        add('dealEndsSoon', `Treaty with ${civ(id)} ends next turn`, leader(id), `treaty:${id}`);
    }
  }

  function cityOwnerAt(index: number, id: number) {
    for (let i = index + 1; i < events.length; i++) {
      const event = events[i];
      if (!event?.seenBy.includes(human)) continue;
      if (event.type === 'CityTransferred' && event.city === id) return event.from;
      if (event.type === 'CityRemoved' && event.city === id) return event.owner;
    }
    return state.cities[id]?.owner;
  }
}

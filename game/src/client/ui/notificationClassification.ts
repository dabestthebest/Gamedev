import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import {
  atWar,
  greatPeopleDashboard,
  isMet,
  reportDeals,
  resourceVisible,
  unitSlot,
} from '#rules/api.ts';
import type { GameEvent, GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { empireName } from './empireContent.ts';

export type NotificationKind =
  | 'warDeclaredOnYou'
  | 'warJoined'
  | 'cityAttacked'
  | 'enemyNearCity'
  | 'cityLost'
  | 'cityGained'
  | 'cityRevolted'
  | 'loyaltyWarning'
  | 'victoryWarning'
  | 'wonderRace'
  | 'wonderLost'
  | 'unitLost'
  | 'wallsDestroyed'
  | 'citySacked'
  | 'pillagedOwn'
  | 'sourceLost'
  | 'barbarianApproaching'
  | 'campSpotted'
  | 'troopsMassing'
  | 'denounced'
  | 'capitalMoved'
  | 'shortfall'
  | 'resourceShortage'
  | 'cityStarved'
  | 'routeEnded'
  | 'religionFounded'
  | 'cityConverted'
  | 'newEraOrAge'
  | 'eraCountdown'
  | 'greatPersonAvailable'
  | 'questResult'
  | 'suzerainLost'
  | 'civEliminated'
  | 'dealEndsSoon'
  | 'dealEnded'
  | 'deliveryMissed'
  | 'cityGrew'
  | 'itemProduced'
  | 'cityFounded'
  | 'techResearched'
  | 'eureka'
  | 'civEra'
  | 'eraLastTurn'
  | 'moment'
  | 'policyAffordable'
  | 'policyTree'
  | 'districtDone'
  | 'wonderCompleted'
  | 'greatPersonRecruited'
  | 'gpClassClosed'
  | 'greatWork'
  | 'pantheonFounded'
  | 'postEstablished'
  | 'levy'
  | 'cityStateNews'
  | 'diplomacyNews'
  | 'attitudeChanged'
  | 'discovery'
  | 'civEagleCaptives'
  | 'promotionAvailable'
  | 'unitUpgraded'
  | 'unitWoke'
  | 'automationIdle'
  | 'freeCityJoined'
  | 'inquisitionReady'
  | 'routeStarted'
  | 'tileClaimed'
  | 'rivalAge'
  | 'rivalEraEntered'
  | 'worldNews';
type Kind = NotificationKind;
const cityStateEvents = {
  CityStateMet: ['cityStateNews', 'first contact'],
  QuestIssued: ['cityStateNews', 'new quest'],
  QuestCompleted: ['questResult', 'quest completed'],
  QuestEnded: ['questResult', 'quest ended'],
  LevyStarted: ['levy', 'levy started'],
  LevyEnded: ['levy', 'levy ended'],
} as const;
const cityEvents = {
  CityStarved: ['cityStarved', 'starved'],
  LoyaltyWarning: ['loyaltyWarning', 'is at risk of revolt'],
  CityRevolted: ['cityRevolted', 'revolted'],
  WallsDestroyed: ['wallsDestroyed', 'lost its walls'],
  CitySacked: ['citySacked', 'was sacked'],
  DistrictCompleted: ['districtDone', 'completed a district'],
  BuildingCompleted: ['districtDone', 'completed a building'],
  ItemProduced: ['itemProduced', 'completed production'],
  CityFounded: ['cityFounded', 'founded'],
  CapitalMoved: ['capitalMoved', 'became your capital'],
  FreeCityJoined: ['freeCityJoined', 'joined your empire'],
  GreatWorkCreated: ['greatWork', 'created a Great Work'],
} as const;
const diplomacyEvents = {
  CivsMet: 'first contact',
  DealConcluded: 'deal concluded',
  TreatySigned: 'treaty signed',
  TreatyEnded: 'treaty ended',
  AllianceLevelUp: 'alliance advanced',
  PeaceMade: 'peace made',
  DealEnded: 'deal ended',
} as const;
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
  const religion = { screen: 'religion' } as const;
  const gp = { screen: 'greatPeople' } as const;
  const cityStates = { screen: 'cityStates' } as const;
  const victory = { screen: 'victory' } as const;
  const gold = { screen: 'reports', tab: 'Gold' } as const;
  const resources = { screen: 'reports', tab: 'Resources' } as const;
  const ownCities = Object.values(state.cities).filter(({ owner }) => owner === human);
  const ownUnit = (id: number) => state.units[id]?.owner === human;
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
        if (event.cause === 'levy') add('cityStateNews', 'Levy unit joined you', cityStates);
        break;
      case 'UnitRemoved':
        if (event.owner !== human) break;
        if (event.cause === 'deficit')
          add('shortfall', `${empireName(event.unitType)} disbanded for lack of gold`, gold);
        if (event.cause === 'killed')
          add('unitLost', `${empireName(event.unitType)} was lost`, tileTarget(event.tile));
        break;
      case 'UnitCaptured':
        if (event.from === human) add('unitLost', 'Your unit was captured', tileTarget(event.tile));
        break;
      case 'ResourceShortage':
        if (event.civ === human)
          add(
            'resourceShortage',
            `${empireName(event.resource)} shortage: ${event.missingSlots} slots`,
            resources,
            event.resource,
          );
        break;
      case 'TreasuryShortfall':
        if (event.civ === human)
          add('shortfall', `Treasury shortfall: ${event.shortfall / 10} gold`, gold);
        break;
      case 'ReligionFounded':
        add(
          'religionFounded',
          `${civ(event.civ)} founded ${empireName(event.religion)}`,
          religion,
          event.religion,
        );
        break;
      case 'ReligionEnhanced':
      case 'PantheonFounded':
        if (met(event.civ) || event.type === 'ReligionEnhanced')
          add(
            'pantheonFounded',
            event.type === 'PantheonFounded'
              ? `${civ(event.civ)} founded ${empireName(event.belief)}`
              : `${empireName(event.religion)} was enhanced`,
            religion,
            String(event.civ),
          );
        break;
      case 'CityConverted':
        if (
          cityOwnerAt(index, event.city) === human &&
          (event.to
            ? state.religion.religions[event.to]?.founder !== human
            : event.from && state.religion.religions[event.from]?.holyCity === event.city)
        )
          add(
            'cityConverted',
            event.to
              ? `${city(event.city)} converted to ${empireName(event.to)}`
              : `${city(event.city)} lost its majority religion`,
            cityTarget(event.city),
          );
        break;
      case 'WorldEraStarted':
      case 'WorldEraCountdown':
        if (event.type === 'WorldEraStarted')
          add('newEraOrAge', `The ${empireName(event.era)} Era has begun`, era);
        else
          add(
            'eraCountdown',
            `The ${empireName(event.era)} Era begins on Turn ${event.startsTurn}`,
            era,
          );
        break;
      case 'AgeStarted':
        if (event.civ === human) add('newEraOrAge', `You entered a ${event.age} Age`, era);
        else if (met(event.civ))
          add('rivalAge', `${civ(event.civ)} entered a ${event.age} Age`, era, String(event.civ));
        break;
      case 'GreatPersonAvailable':
      case 'GreatPersonRecruited':
      case 'GreatPersonActivated':
        if (
          event.type === 'GreatPersonAvailable'
            ? event.civ === human
            : met(event.civ) && (event.type !== 'GreatPersonActivated' || event.civ !== human)
        )
          add(
            event.type === 'GreatPersonAvailable' ? 'greatPersonAvailable' : 'greatPersonRecruited',
            `${empireName(event.person)} ${event.type === 'GreatPersonAvailable' ? 'is available' : event.type === 'GreatPersonActivated' ? 'was activated' : 'was recruited'}`,
            gp,
            gpClass(event.person),
          );
        break;
      case 'GreatPersonOffered':
        add(
          'greatPersonRecruited',
          `New offer: ${event.people.map(empireName).join(', ')}`,
          gp,
          event.cls,
        );
        break;
      case 'CityStateMet':
      case 'QuestIssued':
      case 'QuestCompleted':
      case 'QuestEnded':
      case 'LevyStarted':
      case 'LevyEnded': {
        if (event.civ !== human) break;
        const [kind, message] = cityStateEvents[event.type];
        add(kind, `${civ(event.cityState)}: ${message}`, cityStates, String(event.cityState));
        break;
      }
      case 'EnvoysEarned':
        if (event.civ === human)
          add('cityStateNews', `You earned ${event.count} envoy(s)`, cityStates);
        break;
      case 'SuzerainChanged':
        if (event.from === human)
          add(
            'suzerainLost',
            `You lost suzerainty of ${civ(event.cityState)}`,
            cityStates,
            String(event.cityState),
          );
        else if (event.to === human || (event.to !== null && met(event.cityState)))
          add(
            'cityStateNews',
            `${civ(event.to)} became suzerain of ${civ(event.cityState)}`,
            cityStates,
            String(event.cityState),
          );
        break;
      case 'CityStarved':
      case 'LoyaltyWarning':
      case 'CityRevolted':
      case 'WallsDestroyed':
      case 'CitySacked':
      case 'DistrictCompleted':
      case 'BuildingCompleted':
      case 'ItemProduced': {
        if ((event.type === 'CityRevolted' ? event.from : cityOwnerAt(index, event.city)) !== human)
          break;
        const [kind, message] = cityEvents[event.type];
        add(
          kind,
          `${city(event.city)} ${message}`,
          cityTarget(event.city, event.type === 'LoyaltyWarning' ? 'Loyalty' : undefined),
          kind === 'districtDone' || kind === 'itemProduced' || kind === 'cityStarved'
            ? ''
            : String(event.city),
        );
        break;
      }
      case 'CityFounded':
      case 'CapitalMoved':
      case 'FreeCityJoined':
      case 'GreatWorkCreated': {
        const owner = 'civ' in event ? event.civ : event.to;
        if (owner !== human) break;
        const id = 'city' in event ? event.city : event.to;
        const [kind, message] = cityEvents[event.type];
        add(kind, `${city(id)} ${message}`, cityTarget(id));
        break;
      }
      case 'CityTransferred': {
        const removed = events.find(
          (e) => e.type === 'CityRemoved' && e.city === event.city && e.seenBy.includes(human),
        );
        const tile =
          state.cities[event.city]?.tile ??
          (removed?.type === 'CityRemoved' ? removed.tile : undefined);
        if (
          tile === undefined ||
          event.how === 'revolted' ||
          event.how === 'joined' ||
          (event.from === human && event.how === 'liberated')
        )
          break;
        const nextTransfer = events.find(
          (e) => e.seq > seq && e.type === 'CityTransferred' && e.city === event.city,
        );
        const capture =
          events.some(
            (e) =>
              e.type === 'CaptureChoiceRequired' &&
              e.city === event.city &&
              e.civ === human &&
              e.seq > seq &&
              e.seq < (nextTransfer?.seq ?? Infinity),
          ) ||
          (options.history &&
            !nextTransfer &&
            (event.how === 'captured' || event.how === 'returned') &&
            state.cities[event.city]?.captureChoice?.captor === human);
        if (event.from === human || (event.to === human && !capture))
          add(
            event.from === human ? 'cityLost' : 'cityGained',
            `${city(event.city)} passed to ${civ(event.to)}`,
            tileTarget(tile),
            String(event.city),
          );
        break;
      }
      case 'Pillaged': {
        if (state.map.tiles[event.tile]?.owner !== human) break;
        const resource = state.map.tiles[event.tile]?.resource;
        const cls =
          resource && ctx && resourceVisible(state, ctx.rules, resource, human)
            ? ctx.rules.records[resource]?.class
            : undefined;
        const source =
          event.target === 'improvement' && resource && (cls === 'luxury' || cls === 'strategic')
            ? resource
            : null;
        add(
          source ? 'sourceLost' : 'pillagedOwn',
          `${empireName(source ?? event.id)} was pillaged`,
          tileTarget(event.tile),
          source ?? '',
        );
        break;
      }
      case 'BarbarianApproaching':
        if (event.civ === human)
          add('barbarianApproaching', 'Barbarians approaching', {
            screen: 'unit',
            id: event.unit,
            tile: event.tile,
          });
        break;
      case 'TroopsMassing':
      case 'Denounced':
        if (event.target === human)
          add(
            event.type === 'Denounced' ? 'denounced' : 'troopsMassing',
            `${civ(event.by)} ${event.type === 'Denounced' ? 'denounced you' : 'is massing troops'}`,
            leader(event.by),
            String(event.by),
          );
        break;
      case 'VictoryWarning':
      case 'CivEliminated':
        add(
          event.type === 'VictoryWarning' ? 'victoryWarning' : 'civEliminated',
          event.type === 'VictoryWarning'
            ? `${civ(event.civ)} is approaching a ${event.kind} victory`
            : `${civ(event.civ)} was eliminated`,
          victory,
          event.type === 'VictoryWarning' ? `${event.civ}:${event.kind}` : String(event.civ),
        );
        break;
      case 'WonderLost':
      case 'WonderRaceWarning':
      case 'WonderCompleted':
        if (event.type === 'WonderLost' && cityOwnerAt(index, event.city) === human)
          add(
            'wonderLost',
            `Wonder lost in ${city(event.city)}`,
            cityTarget(event.city, 'Production'),
            String(event.city),
          );
        if (event.type === 'WonderRaceWarning' && event.civ === human)
          add(
            'wonderRace',
            `${civ(event.rival)} is building ${empireName(event.wonder)}`,
            cityTarget(
              ownCities.find((c) =>
                c.queue.some((item) => item.kind === 'wonder' && item.id === event.wonder),
              )?.id ?? -1,
              'Production',
            ),
            event.wonder,
          );
        if (event.type === 'WonderCompleted')
          add(
            'wonderCompleted',
            `${civ(event.civ)} built ${empireName(event.wonder)}`,
            tileTarget(event.tile),
            event.wonder,
            undefined,
            events.some(
              (e, lossIndex) =>
                e.type === 'WonderLost' &&
                e.seenBy.includes(human) &&
                e.to === event.civ &&
                e.wonder === event.wonder &&
                cityOwnerAt(lossIndex, e.city) === human,
            ),
          );
        break;
      case 'TechResearched':
      case 'FutureTechResearched':
      case 'EurekaTriggered':
        if (event.civ === human)
          add(
            event.type === 'EurekaTriggered' ? 'eureka' : 'techResearched',
            event.type === 'FutureTechResearched'
              ? 'Future Tech researched'
              : `${empireName(event.tech)} ${event.type === 'EurekaTriggered' ? 'boosted' : 'researched'}`,
            { screen: 'techTree' },
          );
        break;
      case 'CivEraEntered':
        if (met(event.civ))
          add(
            event.civ === human ? 'civEra' : 'rivalEraEntered',
            `${civ(event.civ)} entered the ${empireName(event.era)} Era`,
            era,
            String(event.civ),
          );
        break;
      case 'MomentEarned':
        if (event.civ === human)
          add('moment', `${empireName(event.moment)}: +${event.score} era score`, era);
        break;
      case 'PolicyAffordable':
      case 'PolicyTreeCompleted':
        if (event.civ === human || (event.type === 'PolicyTreeCompleted' && met(event.civ)))
          add(
            event.type === 'PolicyAffordable' ? 'policyAffordable' : 'policyTree',
            event.type === 'PolicyAffordable'
              ? 'A new policy is affordable'
              : `${civ(event.civ)} completed ${empireName(event.tree)}`,
            { screen: 'policies' },
            String(event.civ),
          );
        break;
      case 'CampDestroyed':
      case 'VillageRewardGranted':
      case 'NaturalWonderDiscovered':
        if ((event.type === 'CampDestroyed' ? event.by : event.civ) === human)
          add(
            'discovery',
            event.type === 'CampDestroyed'
              ? 'Barbarian camp cleared'
              : event.type === 'VillageRewardGranted'
                ? empireName(event.reward)
                : 'Natural wonder discovered',
            tileTarget(
              event.type === 'NaturalWonderDiscovered'
                ? (state.world.naturalWonders[event.wonder]?.tiles[0] ?? -1)
                : event.tile,
            ),
          );
        break;
      case 'PromotionAvailable':
      case 'UnitUpgraded':
        if (ownUnit(event.unit))
          add(
            event.type === 'PromotionAvailable' ? 'promotionAvailable' : 'unitUpgraded',
            event.type === 'PromotionAvailable'
              ? 'Promotion available'
              : `Upgraded to ${empireName(event.to)}`,
            unitTarget(event.unit),
          );
        break;
      case 'UnitOrderChanged':
        if (options.standing && ownUnit(event.unit)) {
          if (
            event.order === 'none' &&
            (event.from === 'heal' || event.from === 'goto' || event.from === 'alert')
          )
            add(
              'unitWoke',
              event.from === 'goto' ? 'Path blocked' : 'Your unit is awaiting orders',
              unitTarget(event.unit),
            );
          if (event.order === 'sleep' && (event.from === 'automate' || event.from === 'explore'))
            add(
              'automationIdle',
              event.from === 'explore'
                ? 'Explorer has no frontier left'
                : 'Builder has nothing to do',
              unitTarget(event.unit),
            );
        }
        break;
      case 'CivsMet':
      case 'DealConcluded':
      case 'TreatySigned':
      case 'TreatyEnded':
      case 'AllianceLevelUp':
      case 'PeaceMade':
      case 'DealEnded': {
        const other = event.a === human ? event.b : event.b === human ? event.a : null;
        const message = diplomacyEvents[event.type];
        if (other !== null)
          add(
            event.type === 'DealEnded' ? 'dealEnded' : 'diplomacyNews',
            `${civ(other)}: ${message}`,
            leader(other),
            String(event.type === 'DealEnded' ? event.deal : other),
            undefined,
            event.type === 'DealEnded' &&
              (event.cause === 'broken' || event.cause === 'resourceLost'),
          );
        else if (event.type === 'PeaceMade' || event.type === 'TreatySigned')
          add(
            'worldNews',
            `${civ(event.a)} and ${civ(event.b)}: ${message}`,
            { screen: 'none' },
            `${event.a}:${event.b}`,
          );
        break;
      }
      case 'ProposalAnswered':
        if (event.from === human || event.to === human) {
          const other = event.to === human ? event.from : event.to;
          add(
            'diplomacyNews',
            options.expired?.has(event.proposal)
              ? `Proposal from ${civ(other)} expired`
              : `${civ(other)}: proposal ${event.accepted ? 'accepted' : 'declined'}`,
            leader(other),
            String(other),
          );
        }
        break;
      case 'PromiseMade':
      case 'PromiseBroken':
        if (event.by === human || (event.type === 'PromiseMade' && event.to === human)) {
          const other = event.to === human ? event.by : event.to;
          add(
            'diplomacyNews',
            `${civ(other)}: ${empireName(event.promise)} promise ${event.type === 'PromiseMade' ? 'made' : 'broken'}`,
            leader(other),
            String(other),
          );
        }
        break;
      case 'AttitudeModifierApplied':
        if (event.to === human)
          add(
            'attitudeChanged',
            `${civ(event.from)}: ${event.value / 10} ${empireName(event.key)}`,
            leader(event.from),
            String(event.from),
          );
        break;
      case 'TurnStarted':
        if (!options.history && turn === state.meta.turn && state.meta.activeCiv === human)
          checks(seq, turn);
        else if (options.history && turn < state.meta.turn) inquisitionChecks(seq, turn, index);
        break;
      case 'WarDeclared': {
        if (event.target === human || event.joined.includes(human)) {
          const name = civ(event.aggressor);
          add(
            event.target === human ? 'warDeclaredOnYou' : 'warJoined',
            event.target === human
              ? `${name[0]!.toUpperCase()}${name.slice(1)} declared war on you`
              : `Your defensive pact pulled you into war with ${name}`,
            leader(event.aggressor),
            String(event.aggressor),
          );
        } else if (event.aggressor !== human) {
          const ally = treatyAt(index, event.target, 'alliance');
          const pact = !ally && treatyAt(index, event.target, 'defensivePact');
          const declaration = `${civ(event.aggressor)} declared war on`;
          const target = civ(event.target);
          if (ally || pact)
            add(
              'warJoined',
              ally
                ? `${declaration} your ally ${target}`
                : `${declaration} ${target}, your defensive pact partner`,
              leader(event.aggressor),
              `${event.aggressor}:${event.target}`,
            );
          else add('worldNews', `${declaration} ${target}`, { screen: 'none' });
        }
        break;
      }
      case 'TileClaimed':
        if (cityOwnerAt(index, event.city) === human)
          add('tileClaimed', 'Tile claimed', tileTarget(event.tile));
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

  function treatyAt(index: number, id: number, kind: 'alliance' | 'defensivePact') {
    for (let i = index + 1; i < events.length; i++) {
      const event = events[i];
      if (
        (event?.type === 'TreatySigned' || event?.type === 'TreatyEnded') &&
        event.kind === kind &&
        event.seenBy.includes(human) &&
        ((event.a === human && event.b === id) || (event.b === human && event.a === id))
      )
        return event.type === 'TreatyEnded';
    }
    const treaty = pair(id)?.[kind];
    return treaty !== undefined && treaty !== null && treaty.since <= events[index]!.turn;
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

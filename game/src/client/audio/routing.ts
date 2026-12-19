import type { GameEvent, GameState } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { SoundId } from './catalogue.ts';
import type { MusicContext } from './music.ts';

const cueEvents = new Set<GameEvent['type']>([
  'UnitMoved',
  'CombatResolved',
  'UnitRemoved',
  'ImprovementBuilt',
  'Pillaged',
  'CityFounded',
  'CityTransferred',
  'CityRazed',
  'WallsDestroyed',
  'DistrictCompleted',
  'WonderCompleted',
  'ReligionSpread',
  'GreatPersonActivated',
  'CampDestroyed',
  'VillageEntered',
  'NaturalWonderDiscovered',
]);
export const needsCue = (event: GameEvent) => cueEvents.has(event.type);
const projects = new Set([
  'proj.launch_booster',
  'proj.launch_guidance',
  'proj.launch_capsule',
  'proj.utopia',
]);

const attacks = {
  'sfx.melee_early': ['warrior', 'eagle_warrior', 'scout', 'spearman', 'heavy_chariot', 'horseman'],
  'sfx.melee_metal': [
    'swordsman',
    'legion',
    'man_at_arms',
    'pikeman',
    'knight',
    'courser',
    'pike_and_shot',
    'cavalry',
    'cuirassier',
  ],
  'sfx.missile': ['at_crew'],
  'sfx.ram': ['galley'],
  'sfx.arrow': ['archer', 'quadrireme'],
  'sfx.crossbow': ['crossbowman'],
  'sfx.throw': ['catapult', 'trebuchet'],
  'sfx.bombard': ['bombard'],
  'sfx.musket': ['musketman', 'line_infantry', 'infantry'],
  'sfx.cannon': ['caravel', 'frigate', 'field_cannon'],
  'sfx.artillery': ['artillery'],
  'sfx.machinegun': ['machine_gun'],
  'sfx.tank': ['tank'],
  'sfx.shipguns': ['ironclad', 'battleship', 'destroyer'],
} satisfies Partial<Record<SoundId, string[]>>;
const byUnit = new Map(
  Object.entries(attacks).flatMap(([id, units]) =>
    units.map((unit) => [`unit.${unit}`, id as SoundId] as const),
  ),
);

export function soundFor(
  e: GameEvent,
  human: number,
  state?: Readonly<GameState>,
  rules?: Ruleset,
  civEra?: (civ: number) => MusicContext['era'],
): SoundId | null {
  if (!e.seenBy.includes(human)) return null;
  switch (e.type) {
    case 'CivTurnStarted':
      return e.civ === human ? 'ui.turn_start' : null;
    case 'UnitMoved': {
      if (e.owner !== human || (e.cause !== 'order' && e.cause !== 'goto')) return null;
      const unit = state?.units[e.unit]?.type;
      const def = unit ? rules?.records[unit] : undefined;
      if (e.embarked || def?.domain === 'naval') return 'sfx.move_naval';
      if (
        def?.class === 'uclass.siege' ||
        unit === 'unit.heavy_chariot' ||
        unit === 'unit.tank' ||
        unit === 'unit.settler' ||
        unit === 'unit.trader'
      )
        return 'sfx.move_wheel';
      if (def?.class === 'uclass.heavy_cavalry' || def?.class === 'uclass.light_cavalry')
        return 'sfx.move_hoof';
      return 'sfx.move_foot';
    }
    case 'CombatResolved': {
      if (e.attacker.unitType) return byUnit.get(e.attacker.unitType) ?? null;
      const era = civEra?.(e.attacker.civ);
      if (era === 'era.modern') return 'sfx.artillery';
      if (era === 'era.renaissance' || era === 'era.industrial') return 'sfx.cannon';
      return 'sfx.arrow';
    }
    case 'UnitPromoted':
    case 'UnitUpgraded':
      return state?.units[e.unit]?.owner === human
        ? e.type === 'UnitPromoted'
          ? 'sfx.promote'
          : 'sfx.upgrade'
        : null;
    case 'UnitRemoved':
      return e.cause === 'killed' ? 'sfx.unit_death' : null;
    case 'ImprovementBuilt':
      return e.civ === human ? 'sfx.improvement' : null;
    case 'Pillaged':
      return 'sfx.pillage';
    case 'CityFounded':
      return 'sfx.city_founded';
    case 'ItemPurchased':
      return state?.cities[e.city]?.owner === human
        ? e.currency === 'faith'
          ? 'ui.faith'
          : 'ui.coins'
        : null;
    case 'CityTransferred':
      return e.to === human ? 'jingle.city_captured' : e.from === human ? 'sfx.bell_loss' : null;
    case 'CityRazed':
      return 'sfx.city_razed';
    case 'WallsDestroyed':
      return 'sfx.walls';
    case 'DistrictCompleted':
      return state?.cities[e.city]?.owner === human ? 'sfx.district' : null;
    case 'ProjectCompleted':
      return e.civ === human && projects.has(e.project) ? 'jingle.project' : null;
    case 'WonderCompleted':
      return e.civ === human ? 'stinger.wonder' : null;
    case 'TechResearched':
      return e.civ === human ? 'jingle.tech' : null;
    case 'EurekaTriggered':
      return e.civ === human ? 'jingle.eureka' : null;
    case 'CivEraEntered':
      return e.civ === human ? 'jingle.era' : null;
    case 'WorldEraStarted':
      return 'jingle.world_era';
    case 'AgeStarted':
      if (e.civ !== human) return null;
      return (
        {
          golden: 'jingle.golden',
          heroic: 'jingle.heroic',
          dark: 'sfx.bell_dark',
          normal: null,
        } as const
      )[e.age];
    case 'PolicyAdopted':
      return e.civ === human ? 'ui.policy' : null;
    case 'PantheonFounded':
    case 'ReligionFounded':
      return e.civ === human ? 'sfx.choir' : null;
    case 'ReligionSpread':
      return 'sfx.religion_spread';
    case 'GreatPersonRecruited':
      return e.civ === human ? 'jingle.gp_recruited' : null;
    case 'GreatPersonActivated':
      return e.civ === human ? 'jingle.gp_activated' : null;
    case 'TradeRouteStarted':
      return e.owner === human ? 'sfx.trade' : null;
    case 'EnvoysSent':
      return e.civ === human ? 'ui.envoy' : null;
    case 'QuestCompleted':
      return e.civ === human ? 'jingle.quest' : null;
    case 'CivsMet':
      return e.a === human || e.b === human ? 'jingle.civs_met' : null;
    case 'WarDeclared':
      return e.aggressor === human || e.target === human || e.joined.includes(human)
        ? 'sfx.bell_war'
        : null;
    case 'PeaceMade':
      return e.a === human || e.b === human ? 'ui.peace' : null;
    case 'CampDestroyed':
      return e.by === human ? 'jingle.camp' : null;
    case 'VillageEntered':
      return e.civ === human ? 'jingle.village' : null;
    case 'NaturalWonderDiscovered':
      return e.civ === human ? 'jingle.natural_wonder' : null;
    case 'VictoryWarning':
      return 'sfx.bell_warning';
    case 'CivEliminated':
      return 'sfx.bell_eliminated';
    case 'SpaceComponentLost':
      return e.civ === human ? 'sfx.bell_loss' : null;
    default:
      return null;
  }
}

export function eventTile(e: GameEvent, state?: Readonly<GameState>) {
  switch (e.type) {
    case 'UnitMoved':
      return e.path.at(-1);
    case 'CombatResolved':
      return e.defender.tile;
    case 'UnitPromoted':
    case 'UnitUpgraded':
      return state?.units[e.unit]?.tile;
    case 'UnitRemoved':
    case 'ImprovementBuilt':
    case 'Pillaged':
    case 'CityFounded':
    case 'CityRazed':
    case 'DistrictCompleted':
      return e.tile;
    case 'WallsDestroyed':
    case 'ReligionSpread':
      return state?.cities[e.city]?.tile;
    default:
      return undefined;
  }
}

import { decodeBitset, hasBit } from '#core/bitset.ts';
import type { TileIndex } from '#core/types.ts';
import { baseItemType } from '#data/itemFamily.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { neighbours } from '#rules/map/selectors.ts';
import type { CivId, TechId } from '#rules/state/ids.ts';
import { boostTech } from './eurekas.ts';
import { resourceVisible, techRow } from './selectors.ts';

const wallBuildings = new Set(['bld.ancient_walls', 'bld.medieval_walls', 'bld.renaissance_walls']);

type ImprovementBuilt = Extract<GameEvent, { type: 'ImprovementBuilt' }>;
type ProspectiveImprovement = Pick<ImprovementBuilt, 'type' | 'tile' | 'improvement'>;

function matchingEurekas(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  event: GameEvent | ProspectiveImprovement,
) {
  const { rules } = ctx;
  const research = state.tech.civs[civ];
  if (!research || !state.civs[civ]?.alive || state.civs[civ]?.kind !== 'major') return [];

  const type = event.type;
  const prospect = type === 'ImprovementBuilt' && !('seq' in event) ? event : undefined;
  const checks = new Map<TechId, boolean>();
  const check = (tech: TechId, events: readonly GameEvent['type'][], test: () => boolean) => {
    if (research.known.includes(tech) || tech in research.boosted) return;
    if (type !== 'CityTransferred' && !events.includes(type)) return;
    if (!checks.get(tech)) checks.set(tech, test());
  };
  const improvementAt = (tile: GameState['map']['tiles'][number], index: number) =>
    prospect?.tile === index ? prospect.improvement : tile.improvement;
  const districts = Object.values(state.districts.byTile).filter(
    (district) => district.complete && state.cities[district.city]?.owner === civ,
  );
  const units = Object.values(state.units).filter((unit) => unit.owner === civ);
  const building = (id: string, count = 1) =>
    districts
      .flatMap(({ buildings }) => buildings)
      .filter(({ id: type }) => type === id || baseItemType(rules, type) === id).length >= count;
  const district = (id: string, count = 1) =>
    districts.filter(({ type }) => type === id || baseItemType(rules, type) === id).length >= count;
  const unit = (ids: readonly string[], count: number) =>
    units.filter(({ type }) => {
      const row = rules.records[type];
      return [type, baseItemType(rules, type), row?.class].some(
        (id) => typeof id === 'string' && ids.includes(id),
      );
    }).length >= count;
  const improvement = (id: string, count = 1, resource?: string) =>
    state.map.tiles.filter(
      (tile, index) =>
        tile.owner === civ &&
        improvementAt(tile, index) === id &&
        (!resource ||
          (tile.resource !== null &&
            (resource === 'any' || tile.resource === resource) &&
            resourceVisible(state, rules, tile.resource, civ))),
    ).length >= count;
  const kills = (key: string, count = 1) =>
    (state.stats[civ]?.[`combat.kills_${key}`] ?? 0) >= count;
  const meetsMajor = (id: CivId) => state.civs[id]?.kind === 'major';
  const pactOrAlliance = () =>
    state.civs.some(({ id, alive, kind }) => {
      if (!alive || id === civ || kind !== 'major') return false;
      const pair = state.diplomacy.pairs[`${Math.min(civ, id)}:${Math.max(civ, id)}`];
      return Boolean(pair?.defensivePact || pair?.alliance);
    });
  const scientist = (era?: string) => {
    if (event.type !== 'GreatPersonRecruited') return false;
    const row = rules.records[event.person];
    return row?.class === 'gp.great_scientist' && (era === undefined || row.era === era);
  };
  const continents = () => {
    const sizes = new Map<number, number>();
    const explored = new Set<number>();
    const bits = decodeBitset(state.civs[civ]!.explored, state.map.tiles.length);
    for (const [index, { landmass }] of state.map.tiles.entries()) {
      if (landmass <= 0) continue;
      sizes.set(landmass, (sizes.get(landmass) ?? 0) + 1);
      if (hasBit(bits, index)) explored.add(landmass);
    }
    const min = rules.constants.TECH?.EUREKA_CONTINENT_MIN_TILES ?? 30;
    return [...explored].filter((id) => sizes.get(id)! >= min).length >= 2;
  };
  const naval = ['uclass.naval_melee', 'uclass.naval_ranged'];
  const cavalry = ['uclass.light_cavalry', 'uclass.heavy_cavalry'];
  check(
    'tech.sailing',
    ['CityFounded'],
    () =>
      event.type === 'CityFounded' &&
      neighbours(state, event.tile).some((tile) => {
        const terrain = state.map.tiles[tile]?.terrain;
        return terrain === 'ter.coast' || terrain === 'ter.ocean';
      }),
  );
  check(
    'tech.astrology',
    ['NaturalWonderDiscovered'],
    () => event.type === 'NaturalWonderDiscovered',
  );
  check(
    'tech.writing',
    ['CivsMet', 'CityStateMet'],
    () =>
      event.type === 'CityStateMet' ||
      (event.type === 'CivsMet' && meetsMajor(event.a === civ ? event.b : event.a)),
  );
  check('tech.masonry', ['ImprovementBuilt'], () => improvement('imp.quarry'));
  check('tech.bronze_working', ['CombatResolved'], () => kills('barbarian', 3));
  check('tech.archery', ['CombatResolved'], () => kills('total'));
  check('tech.the_wheel', ['ImprovementBuilt', 'TechResearched'], () =>
    improvement('imp.mine', 1, 'any'),
  );
  check('tech.currency', ['TradeRouteStarted'], () =>
    Object.values(state.trade.routes).some(({ owner }) => owner === civ),
  );
  check(
    'tech.drama_poetry',
    ['WonderCompleted', 'BuildingCompleted'],
    () => event.type === 'WonderCompleted' || building('bld.monument', 3),
  );
  check(
    'tech.mathematics',
    ['DistrictCompleted', 'BuildingCompleted'],
    () =>
      new Set(
        districts
          .filter(({ type }) => rules.records[type]?.specialty === true)
          .map(({ type }) => type),
      ).size >= 3 || building('bld.ancient_walls'),
  );
  check(
    'tech.iron_working',
    ['ImprovementBuilt', 'CombatResolved', 'TechResearched'],
    () => improvement('imp.mine', 1, 'res.iron') || kills('by_melee', 2),
  );
  check('tech.horseback_riding', ['ImprovementBuilt'], () => improvement('imp.pasture'));
  check(
    'tech.shipbuilding',
    ['UnitCreated', 'ImprovementBuilt'],
    () => unit(naval, 2) || improvement('imp.fishing_boats', 2),
  );
  check(
    'tech.theology',
    ['ReligionFounded', 'BuildingCompleted'],
    () => event.type === 'ReligionFounded' || building('bld.shrine', 3),
  );
  check('tech.apprenticeship', ['ImprovementBuilt'], () => improvement('imp.mine', 3));
  check(
    'tech.machinery',
    ['UnitCreated', 'DistrictCompleted'],
    () => unit(['uclass.ranged'], 3) || district('dist.aqueduct'),
  );
  check('tech.chivalry', ['UnitCreated'], () => unit(cavalry, 3));
  check(
    'tech.education',
    ['GreatPersonRecruited', 'BuildingCompleted'],
    () => scientist() || building('bld.library', 3),
  );
  check(
    'tech.castles',
    ['PolicyAdopted', 'CombatResolved'],
    () =>
      (state.culture.civs[civ]?.policies.length ?? 0) >= 6 || kills('of_cavalry_by_anti_cavalry'),
  );
  check('tech.printing_press', ['BuildingCompleted'], () => building('bld.university', 2));
  check('tech.banking', ['BuildingCompleted'], () => building('bld.market', 2));
  check(
    'tech.gunpowder',
    ['BuildingCompleted', 'DistrictCompleted'],
    () => building('bld.armory') || district('dist.encampment', 2),
  );
  check(
    'tech.metallurgy',
    ['UnitCreated', 'BuildingCompleted'],
    () =>
      unit(['uclass.siege'], 2) ||
      districts.filter(({ city, type, buildings }) => {
        if (type !== 'dist.city_center' || !buildings.some(({ id }) => wallBuildings.has(id)))
          return false;
        const record = state.cities[city]!;
        // Combat adds the new tier's HP later in this same BuildingCompleted reaction.
        const completing =
          event.type === 'BuildingCompleted' &&
          event.city === city &&
          wallBuildings.has(event.building);
        return record.hp > 0 && (record.wallHp > 0 || completing);
      }).length >= 3,
  );
  check(
    'tech.navigation',
    ['TilesRevealed', 'DistrictCompleted'],
    () => continents() || district('dist.harbor', 2),
  );
  check('tech.mass_production', ['ImprovementBuilt'], () => improvement('imp.lumber_mill'));
  check('tech.scientific_theory', ['BuildingCompleted'], () => building('bld.university', 3));
  check('tech.industrialization', ['BuildingCompleted'], () => building('bld.workshop', 2));
  check('tech.ballistics', ['UnitCreated'], () => unit(['unit.bombard'], 2));
  check('tech.military_science', ['CombatResolved'], () => kills('by_heavy_cavalry'));
  check('tech.steam_power', ['BuildingCompleted'], () => building('bld.shipyard', 2));
  check(
    'tech.rifling',
    ['ImprovementBuilt', 'UnitCreated', 'TechResearched'],
    () => improvement('imp.mine', 1, 'res.niter') || unit(['unit.musketman'], 3),
  );
  check(
    'tech.electricity',
    ['DistrictCompleted', 'UnitCreated'],
    () => district('dist.theater_square', 3) || unit(['unit.caravel', 'unit.frigate'], 2),
  );
  check(
    'tech.steel',
    ['ImprovementBuilt', 'UnitCreated', 'TechResearched'],
    () => improvement('imp.mine', 1, 'res.coal') && unit(['unit.ironclad'], 1),
  );
  check('tech.replaceable_parts', ['UnitCreated'], () => unit(['unit.line_infantry'], 3));
  check(
    'tech.chemistry',
    ['TreatySigned'],
    () =>
      (event.type !== 'TreatySigned' ||
        event.kind === 'defensivePact' ||
        event.kind === 'alliance') &&
      pactOrAlliance(),
  );
  check(
    'tech.combustion',
    ['ImprovementBuilt', 'UnitCreated'],
    () => improvement('imp.oil_well') || unit(['unit.battleship'], 2),
  );
  check(
    'tech.rocketry',
    ['GreatPersonRecruited', 'BuildingCompleted'],
    () => scientist('era.modern') || building('bld.research_lab', 2),
  );
  const triggered = [...checks].flatMap(([id, met]) => {
    const row = met ? techRow(rules, id) : undefined;
    return row ? [row] : [];
  });
  return triggered.sort((a, b) => a.col - b.col || a.row - b.row);
}

export function evaluateEurekas(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  event: GameEvent,
) {
  for (const row of matchingEurekas(state, ctx, civ, event)) {
    boostTech(state, ctx, civ, row, 'trigger');
  }
}

export function improvementTriggersEureka(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  tile: TileIndex,
  improvement: ImprovementBuilt['improvement'],
) {
  const current = state.map.tiles[tile];
  if (current?.owner !== civ || current.improvement === improvement) return false;
  const prospect = { type: 'ImprovementBuilt', tile, improvement } as const;
  return matchingEurekas(state, ctx, civ, prospect).length > 0;
}

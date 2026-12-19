import type { Ruleset } from '#data/ruleset.ts';
import { amenitySurplus, getBlockers, growthState, loyaltyOf } from '#rules/api.ts';
import type { createContext, GameEvent, GameState } from '#rules/api.ts';

export function lessonEvents(
  events: readonly GameEvent[],
  state: GameState,
  civ: number,
  rules: Ruleset,
) {
  return events.flatMap((event): string[] => {
    switch (event.type) {
      case 'CityFounded':
        return event.civ === civ ? ['firstCity'] : [];
      case 'UnitMoved':
        return event.owner === civ && event.cause === 'order' ? ['movement'] : [];
      case 'TilesRevealed':
        return event.civ === civ &&
          event.tiles.some(
            (i) => state.world.villages.includes(i) || state.map.tiles[i]?.naturalWonder,
          )
          ? ['exploration']
          : [];
      case 'CombatResolved': {
        const max = rules.constants.UNIT?.UNIT_MAX_HP ?? 100;
        const healing = [event.attacker, event.defender].some(
          (side) =>
            side.kind === 'unit' && side.civ === civ && side.hpAfter > 0 && side.hpAfter < max,
        );
        const capture =
          event.kind === 'melee' &&
          event.attacker.civ === civ &&
          event.defender.civ !== civ &&
          event.defender.kind === 'city' &&
          event.defender.hpBefore > 0 &&
          event.defender.hpAfter === 0;
        return [...(healing ? ['healing'] : []), ...(capture ? ['captureMelee'] : [])];
      }
      case 'CivsMet':
        return event.a === civ || event.b === civ ? ['diplomacy'] : [];
      case 'CityStateMet':
        return event.civ === civ ? ['cityStates'] : [];
      case 'UnitCreated':
        return event.owner === civ && event.unitType === 'unit.builder' ? ['builder'] : [];
      case 'ImprovementBuilt': {
        const resource = state.map.tiles[event.tile]?.resource;
        const category = resource && rules.records[resource]?.class;
        return event.civ === civ && (category === 'luxury' || category === 'strategic')
          ? ['resources']
          : [];
      }
      case 'EurekaTriggered':
        return event.civ === civ ? ['eureka'] : [];
      case 'PolicyAffordable':
        return event.civ === civ ? ['policies'] : [];
      case 'PantheonAvailable':
        return event.civ === civ ? ['pantheon'] : [];
      case 'MomentEarned':
        return event.civ === civ ? ['eras'] : [];
      case 'CaptureChoiceRequired':
        return event.civ === civ ? ['capture'] : [];
      case 'TechResearched':
        return event.civ === civ
          ? event.tech === 'tech.the_wheel'
            ? ['trade']
            : event.tech === 'tech.shipbuilding'
              ? ['embark']
              : []
          : [];
      case 'TurnStarted':
        return event.turn === 10 ? ['victories'] : [];
      case 'WarDeclared':
        return event.target === civ || event.aggressor === civ || event.joined.includes(civ)
          ? ['war']
          : [];
      case 'ReligionFounded':
        return event.civ === civ || event.seenBy.includes(civ) ? ['religionSpread'] : [];
      case 'VictoryWarning':
        return event.civ !== civ && event.seenBy.includes(civ) ? ['victoryThreat'] : [];
      default:
        return [];
    }
  });
}

export function lessonState(
  state: GameState,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  visible: ReadonlySet<number>,
) {
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  const known = state.tech.civs[civ]?.known ?? [];
  const unlocked = (category: string) =>
    (ctx.rules.order[category] ?? []).some((id) => {
      const row = ctx.rules.records[id];
      return (
        typeof row?.tech === 'string' &&
        known.some((tech) => tech === row.tech) &&
        (!row.civ || row.civ === state.civs[civ]?.civType)
      );
    });
  return [
    ...(state.meta.turn === 1 && !cities.length ? ['start'] : []),
    ...(Object.values(state.units).some(
      ({ owner, tile }) => state.civs[owner]?.kind === 'barbarian' && visible.has(tile),
    )
      ? ['barbarians']
      : []),
    ...(unlocked('dist') ? ['districts'] : []),
    ...(cities.some((city) => growthState(state, ctx, city) === 'capped') ? ['housing'] : []),
    ...(cities.some((city) => amenitySurplus(state, ctx, city) < 0) ? ['amenities'] : []),
    ...(Object.values(state.greatPeople.points[civ] ?? {}).some((points) => points > 0)
      ? ['greatPeople']
      : []),
    ...(cities.some(({ id }) => {
      const loyalty = loyaltyOf(state, ctx, id);
      return loyalty !== null && loyalty.value < 750;
    })
      ? ['loyalty']
      : []),
    ...(unlocked('won') ? ['wonders'] : []),
  ];
}

export function idleUnits(
  state: GameState,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
) {
  return getBlockers(state, civ, ctx).flatMap((blocker) =>
    'unit' in blocker && blocker.unit !== undefined ? [blocker.unit] : [],
  );
}

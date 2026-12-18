import { AI_POWER_X100 } from '#core/_generated/tables.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  attitude,
  captureLoyaltyPreview,
  closeToVictoryStage,
  militaryPower,
  massingWarned,
  relationship,
  treaties,
  validateCommand,
  warRecord,
} from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type City = GameState['cities'][number];
type Train = Extract<
  Extract<Command, { type: 'SetQueue' }>['items'][number],
  { kind: 'unit' }
>['id'];

const strengthPower = (cs: number) => AI_POWER_X100[Math.min(150, Math.max(0, cs))] ?? 0;

export function strategyView(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  cities: readonly City[],
  visible: (tile: number) => boolean,
  distance: (a: number, b: number) => number,
  landing: (tile: number) => unknown,
) {
  const { rules } = ctx;
  const own = state.civs[civ]!;
  const turn = state.meta.turn;
  const techs = state.tech.civs[civ]?.known ?? [];
  const tuning = rules.constants.AIPLANNING!;
  const diplomacy = rules.constants.DIP!;
  const warWith = (id: number) => warRecord(state, civ, id);
  const units = Object.values(state.units).flatMap((unit) => {
    const row = rules.records[unit.type];
    if (
      unit.hp <= 0 ||
      (unit.owner !== civ && !visible(unit.tile)) ||
      typeof row?.class !== 'string' ||
      rules.records[row.class]?.military !== true
    )
      return [];
    const kind = state.civs[unit.owner]?.kind;
    return [
      {
        ...unit,
        cs: Number(row?.cs ?? 0),
        garrison:
          !unit.embarked && (row?.class === 'uclass.melee' || row?.class === 'uclass.anti_cavalry'),
        power: Math.floor((strengthPower(Number(row?.cs ?? 0)) * unit.hp) / 100),
        friendly:
          unit.owner === civ || !!relationship(state, rules, civ, unit.owner)?.allianceLevel,
        hostile:
          unit.owner !== civ &&
          (kind === 'barbarian' || kind === 'freeCities' || !!warWith(unit.owner)),
      },
    ];
  });
  const ownPower = militaryPower(state, rules, civ);
  const landmasses = new Set(cities.map(({ tile }) => state.map.tiles[tile]!.landmass));
  const distanceToOwn = (tile: number) =>
    Math.min(...cities.map((city) => distance(tile, city.tile)));
  const seen = Object.values(state.cities).filter(
    ({ tile, owner }) => owner !== civ && visible(tile),
  );
  const foreignTiles = new Map<number, number[]>();
  const remember = (owner: number, tile: number) => {
    const tiles = foreignTiles.get(owner) ?? [];
    tiles.push(tile);
    foreignTiles.set(owner, tiles);
  };
  for (const { owner, tile } of seen) remember(owner, tile);
  for (const [key, cell] of Object.entries(own.seen))
    if (
      cell.owner !== null &&
      cell.owner !== civ &&
      cell.cityPopulation !== null &&
      !visible(Number(key))
    )
      remember(cell.owner, Number(key));
  const isLandReachable = (tile: number) => landmasses.has(state.map.tiles[tile]!.landmass);
  const profile = own.leader
    ? rules.aiProfiles?.leaders[own.leader]
    : Object.values(rules.aiProfiles?.leaders ?? {}).find(({ civ: id }) => own.civType === id);
  const rivals = state.civs.flatMap(({ id, alive, kind, isHuman }) => {
    if (id === civ || !alive || kind !== 'major') return [];
    const relation = relationship(state, rules, civ, id);
    if (!relation) return [];
    const opinion = attitude(state, rules, civ, id, ctx.options);
    const embargo = treaties(state, civ, id);
    const tiles = foreignTiles.get(id) ?? [];
    const cities = seen.filter(({ owner }) => owner === id);
    const denouncedAt = relation.denouncedBy.map(
      (by) => state.diplomacy.views[`${by}>${by === civ ? id : civ}`]?.denounced ?? turn,
    );
    return [
      {
        id,
        isHuman,
        relation,
        denouncedAt,
        war: warWith(id),
        blocked: !!(
          embargo.friendship ||
          embargo.defensivePact ||
          embargo.alliance ||
          relation.peaceTreatyTurns
        ),
        promises: state.diplomacy.views[`${id}>${civ}`]?.promises ?? [],
        band: opinion?.band ?? 'neutral',
        attitude: opinion?.total ?? 0,
        denialClaims: state.civs.filter(
          (seat) =>
            seat.id !== civ &&
            seat.alive &&
            !seat.isHuman &&
            state.ai[seat.id]?.numbers.denialTarget === id,
        ).length,
        power: militaryPower(state, rules, id),
        techs: state.tech.civs[id]?.known.length ?? 0,
        policies: state.culture.civs[id]?.policies.length ?? 0,
        reachable: tiles.some(isLandReachable) || tiles.some(landing),
        nearby: landmasses.size && tiles.length ? Math.min(...tiles.map(distanceToOwn)) : null,
        forwardSettled: cities.some(
          ({ tile, founder, foundedTurn }) =>
            founder === id && turn - foundedTurn <= 30 && distanceToOwn(tile) <= 5,
        ),
        reconquest: cities.some(({ founder }) => founder === civ),
        loyalty: () =>
          cities
            .filter(({ tile }) => isLandReachable(tile))
            .map(({ id }) => captureLoyaltyPreview(state, ctx, id, civ)?.changeGarrisoned)
            .filter((change): change is number => change !== undefined),
        denial: () => closeToVictoryStage(state, rules, id),
        warned: massingWarned(state, civ, id),
      },
    ];
  });
  const maxCityHp = rules.constants.UNIT?.CITY_MAX_HP ?? 200;
  const knownMelee = Math.max(
    0,
    ...(rules.order.unit ?? []).map((id) => {
      const row = rules.records[id]!;
      return (row.class === 'uclass.melee' || row.class === 'uclass.anti_cavalry') &&
        (row.civ == null || own.civType === row.civ) &&
        (row.tech == null || techs.some((tech) => tech === row.tech))
        ? Number(row.cs ?? 0)
        : 0;
    }),
  );
  const cityPower = (city: City) => {
    const unit = rules.constants.UNIT;
    const garrison = units.find((u) => u.owner === civ && u.tile === city.tile && u.garrison);
    const districts = Object.values(state.districts.byTile).filter(
      ({ city: id }) => id === city.id,
    );
    const buildings = state.districts.byTile[city.tile]?.buildings ?? [];
    const walls = ['bld.ancient_walls', 'bld.medieval_walls', 'bld.renaissance_walls'];
    const tier =
      city.wallHp > 0 && !techs.includes('tech.steel')
        ? Math.max(0, ...buildings.map(({ id }) => walls.indexOf(id) + 1))
        : 0;
    const specialty = districts.filter(
      (site) => site.complete && rules.records[site.type]?.specialty,
    ).length;
    const cs =
      Math.max(knownMelee - (unit?.CITY_UNIT_OFFSET ?? 10), garrison?.cs ?? 0) +
      tier * (unit?.WALL_CS_PER_TIER ?? 3) +
      specialty * (unit?.DISTRICT_CS ?? 2) +
      (state.map.tiles[city.tile]?.relief === 'hills' ? (unit?.HILLS_CITY_CS ?? 3) : 0) +
      (buildings.some(({ id }) => id === 'bld.palace') ? (unit?.CAPITAL_CS ?? 3) : 0);
    return {
      power: Math.floor((strengthPower(cs) * (city.hp + city.wallHp)) / maxCityHp),
      garrison: garrison?.power ?? 0,
    };
  };
  const local = (tile: number, radius: number) =>
    units.filter((unit) => distance(tile, unit.tile) <= radius);
  const threat = cities.map((city) => {
    const { power, garrison } = cityPower(city);
    const danger = local(city.tile, tuning.THREAT_RADIUS!).reduce(
      (sum, unit) => sum + (unit.hostile ? unit.power : 0),
      0,
    );
    return {
      city: city.id,
      threatened: danger > 0 && 100 * danger >= tuning!.THREAT_RATIO! * (power + garrison),
    };
  });
  const unique = (rules.order.unit ?? []).find(
    (id) =>
      rules.records[id]?.civ === own.civType && typeof rules.records[id]?.replaces === 'string',
  ) as Train | undefined;
  const uniqueReady =
    !!unique &&
    units.filter(({ owner, type }) => owner === civ && type === unique).length >=
      tuning.UNIQUE_WINDOW_UNITS! &&
    cities.some(
      ({ id }) =>
        validateCommand(
          state,
          { type: 'SetQueue', civ, city: id, items: [{ kind: 'unit', id: unique }], repeat: false },
          ctx,
        ).ok,
    );
  const freeCity = seen
    .filter(
      ({ owner, tile }) =>
        state.civs[owner]?.kind === 'freeCities' &&
        distanceToOwn(tile) <= 8 &&
        isLandReachable(tile),
    )
    .map(({ id, founder, owner, acquired }) => ({
      id,
      owner,
      motivation:
        tuning.MOT_FREE_CITY! +
        (founder === civ || acquired.from === civ ? tuning.MOT_FREE_CITY_OWN! : 0),
      reachable: true,
    }))
    .sort((a, b) => b.motivation - a.motivation || a.id - b.id)[0];
  return {
    seed: state.meta.setup.seed,
    turn,
    civ,
    profile,
    tuning,
    diplomacy,
    techs,
    forced: state.meta.setup.flags.aiFocusPreferred === true,
    difficulty: rules.aiProfiles?.difficulties[state.meta.setup.difficulty],
    difficultyId: state.meta.setup.difficulty,
    power: ownPower,
    policies: state.culture.civs[civ]?.policies.length ?? 0,
    rivals,
    freeCity,
    threat,
    uniqueReady,
    foreignCapitals: cities.filter(
      ({ id, founder }) => founder !== civ && state.civs[founder]?.originalCapital === id,
    ).length,
    influence: (tile: number, side: 'friendly' | 'hostile') =>
      local(tile, tuning!.INFLUENCE_RADIUS!).reduce(
        (sum, unit) => sum + (unit[side] ? unit.power / (1 + distance(tile, unit.tile)) : 0),
        0,
      ),
    defense: {
      active:
        ((rivals.some(({ war }) => war) ||
          seen.some(({ owner }) => state.civs[owner]?.kind === 'freeCities') ||
          units.some(({ owner }) => state.civs[owner]?.kind === 'freeCities')) &&
          cities.some((city) => {
            const area = local(city.tile, tuning!.DEFEND_RADIUS!);
            const sum = (side: 'friendly' | 'hostile') =>
              area.reduce((power, unit) => power + (unit[side] ? unit.power : 0), 0);
            const hostile = sum('hostile');
            return hostile > 0 && hostile * 100 >= tuning!.DEFEND_RATIO! * sum('friendly');
          })) ||
        cities.some(({ hp }) => 100 * hp < maxCityHp * tuning!.DEFEND_CITY_HP_PCT!) ||
        Object.keys(state.ai[civ]?.cityPlans ?? {}).some(
          (id) => state.cities[Number(id)]?.owner !== civ,
        ) ||
        Object.values(state.cities).some(
          ({ owner, acquired }) => owner !== civ && acquired.from === civ && acquired.turn === turn,
        ),
      quiet: cities.every(
        ({ tile }) => !local(tile, tuning!.DEFEND_RADIUS!).some(({ hostile }) => hostile),
      ),
    },
  };
}

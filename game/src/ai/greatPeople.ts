import { compareString } from '#core/sort.ts';
import { unitSlot } from '#rules/api.ts';
import type { Command, researchCost } from '#rules/api.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type People = ReturnType<View['greatPeople']>;
type City = People['cities'][number];
type Unit = People['units'][number];
type Attempt = (command: Command) => boolean;
type GreatPersonId = Extract<Command, { type: 'RecruitGreatPerson' }>['person'];
type TechId = Parameters<typeof researchCost>[3];
type Params = Readonly<Record<string, unknown>>;
const number = (value: unknown) => (typeof value === 'number' ? value : 0);
const grants = (people: People, person: GreatPersonId) =>
  ((people.rules.records[person]?.grants ?? []) as Record<string, Params>[]).flatMap((row) =>
    Object.entries(row),
  );

function domainUnits(people: People, domain: unknown) {
  const slot = domain === 'naval' ? 'ship' : 'military';
  return people.units.filter((unit) => unit.hp > 0 && unitSlot(people.rules, unit.type) === slot);
}

function largestGroup(people: People, units: Unit[]) {
  const remaining = new Set(units.toSorted((a, b) => a.id - b.id));
  let largest: Unit[] = [];
  for (const first of remaining) {
    remaining.delete(first);
    const group = [first];
    for (const member of group) {
      for (const next of remaining) {
        if (people.distance(member.tile, next.tile) > 1) continue;
        remaining.delete(next);
        group.push(next);
      }
    }
    if (group.length > largest.length) largest = group;
  }
  return largest;
}

function focusClass(focus: People['focus']) {
  return focus === 'science'
    ? 'gp.great_scientist'
    : focus === 'culture'
      ? 'gp.great_artist'
      : focus === 'domination'
        ? 'gp.great_general'
        : null;
}

function loyaltyGain(people: People, city: City, params: Params, turns = 0) {
  return people.loyalty.flatMap((row) => {
    const amount =
      row.city.id === city.id
        ? number(params.target)
        : people.distance(city.tile, row.city.tile) <= people.rules.constants.GP!.GP_LOYALTY_RANGE!
          ? number(params.other)
          : 0;
    const arrivalValue = row.value + turns * row.change.total;
    const gain = Math.min(amount, (people.rules.constants.LOY!.LOYALTY_MAX! - arrivalValue) / 10);
    return gain > 0 && row.change.total < 0 ? [{ ...row, gain }] : [];
  });
}

function grantValue(people: People, person: GreatPersonId, city: City | undefined, tile: number) {
  const { rules } = people;
  const perTurn = rules.constants.AI!.LUMP_TURNS! * 2;
  return grants(people, person).reduce((sum, [kind, params]) => {
    switch (kind) {
      case 'gold':
        return sum + number(params.amount) / 10;
      case 'culture':
        return sum + number(params.amount) / 5;
      case 'eureka':
        return sum + people.eureka(params.tech as TechId);
      case 'randomEureka': {
        const pool = people.eurekaPool(params.eras as string[]);
        return (
          sum + (number(params.count) * pool.reduce((a, b) => a + b, 0)) / Math.max(1, pool.length)
        );
      }
      case 'building':
        return (
          sum +
          (city
            ? (params.buildings as { id: string; tech?: TechId }[])
                .filter(
                  ({ id, tech }) =>
                    !people.hasBuilding(city.id, id) && (!tech || people.researched.includes(tech)),
                )
                .reduce((value, { id }) => value + number(rules.records[id]?.cost) * 0.4, 0)
            : 0)
        );
      case 'unit': {
        const row =
          typeof params.type === 'string'
            ? rules.records[params.type]
            : (rules.order.unit ?? [])
                .map((id) => rules.records[id]!)
                .filter(
                  (row) =>
                    row.class === params.line &&
                    (typeof row.tech !== 'string' ||
                      people.researched.includes(row.tech as TechId)),
                )
                .sort((a, b) => number(b.cost) - number(a.cost))[0];
        const military = typeof row?.class === 'string' && rules.records[row.class]?.military;
        return (
          sum +
          number(row?.cost) *
            0.4 *
            (military && domainUnits(people, 'land').length > people.militaryTarget ? 0.3 : 1) +
          (row ? 15 * number(params.promotionLevels) : 0)
        );
      }
      case 'tiles':
        return sum + 20 * number(params.count);
      case 'envoys':
        return sum + 40 * number(params.count);
      case 'greatWork':
        return (
          sum +
          (number(rules.records[person]?.greatWorkCulture) / 10) *
            perTurn *
            people.yieldWeight('culture')
        );
      case 'promote':
      case 'heal': {
        const units = domainUnits(people, params.domain).filter(
          (unit) => people.distance(tile, unit.tile) <= rules.constants.GP!.GP_EFFECT_RANGE!,
        );
        return (
          sum +
          (kind === 'promote'
            ? units.length * 15 * number(params.levels)
            : units.reduce(
                (hp, unit) => hp + ((rules.constants.UNIT?.UNIT_MAX_HP ?? 100) - unit.hp) / 2,
                0,
              ))
        );
      }
      case 'loyalty':
        return (
          sum +
          (city
            ? loyaltyGain(people, city, params).reduce((value, { gain }) => value + 2 * gain, 0)
            : 0)
        );
      case 'wonderProduction': {
        const site = city && people.wonders.find((site) => site.city === city.id);
        return (
          sum +
          (site
            ? site.cost *
              0.004 *
              ((params.matchEras as unknown[]).includes(site.era)
                ? number(params.matchPct)
                : number(params.otherPct))
            : 0)
        );
      }
      case 'science':
        return sum + (city ? people.scienceGrant(city, params) : 0);
      default:
        return sum;
    }
  }, 0);
}

export function personValue(view: View, person: GreatPersonId) {
  const people = view.greatPeople();
  return valueOf(people, person, view.memory?.cityPlans ?? {});
}

function valueOf(
  people: People,
  person: GreatPersonId,
  plans: NonNullable<View['memory']>['cityPlans'],
) {
  const { rules } = people;
  const row = rules.records[person]!;
  const cls = row.class;
  const targets = people.targets(person);
  const kind = (row.site as { kind: string }).kind;
  if (cls === 'gp.great_admiral' && !people.hasCoastalCity) return 0;
  const plannedSlot =
    cls === 'gp.great_artist' &&
    !targets.length &&
    people.cities.some(({ id }) =>
      Object.values(plans[id] ?? {}).some(
        (type) => baseType(people, type) === 'dist.theater_square',
      ),
    );
  if (cls === 'gp.great_artist' && !targets.length && !plannedSlot) return 0;
  const activation = Math.max(
    0,
    plannedSlot ? grantValue(people, person, undefined, 0) : 0,
    ...targets.map((city) => grantValue(people, person, city, city.tile)),
    ...(kind === 'anywhere'
      ? people.units.map(({ tile }) => grantValue(people, person, undefined, tile))
      : []),
  );
  const legacy = (
    (row.legacy ?? []) as {
      kind: string;
      scope: string;
      params: Params;
      when: { kind: string; params: Params }[];
    }[]
  ).reduce((total, effect) => {
    if (effect.kind !== 'yield.flat') return total;
    const cities = people.cities.filter(
      ({ id }) =>
        (effect.scope !== 'capital' || id === people.capital) &&
        effect.when.every(
          ({ kind, params }) =>
            kind === 'cityHasBuilding' && people.hasBuilding(id, String(params.building)),
        ),
    );
    return (
      total +
      (number(effect.params.amount) / 10) *
        people.yieldWeight(String(effect.params.yield)) *
        (effect.scope === 'civ' ? 1 : cities.length)
    );
  }, 0);
  const value = activation + legacy * rules.constants.AI!.LUMP_TURNS! * 2;
  return (
    value * (cls === focusClass(people.focus) ? rules.constants.AIWORLD!.GP_FOCUS_MULT! / 100 : 1)
  );
}

const baseType = (people: People, id: string) => people.rules.records[id]?.replaces ?? id;

export function recruitGreatPeople(
  civ: number,
  view: () => View,
  attempt: Attempt,
  purchase: (command: Extract<Command, { type: 'PatronizeGreatPerson' }>) => boolean,
) {
  const initial = view();
  const people = initial.greatPeople();
  const rows = people.offers().filter(({ cls }) => cls !== 'gp.great_prophet');
  if (!rows.some(({ offers }) => offers.length)) return;
  const legal = initial.legal();
  const available = new Set(
    legal.flatMap((cmd) => (cmd.type === 'RecruitGreatPerson' ? [cmd.person] : [])),
  );
  const ordered = rows
    .flatMap(({ cls, offers }) =>
      offers.map((offer) => ({
        ...offer,
        cls,
        value: valueOf(people, offer.person, initial.memory?.cityPlans ?? {}),
      })),
    )
    .sort((a, b) => b.value - a.value || compareString(a.person, b.person));
  for (const { person, value } of ordered) {
    if (value <= 0) attempt({ type: 'PassGreatPerson', civ, person });
    else if (available.has(person)) attempt({ type: 'RecruitGreatPerson', civ, person });
  }
  const tuning = people.rules.constants.AIWORLD!;
  for (const { person, value, cls } of ordered) {
    if (value <= 0 || available.has(person)) continue;
    const current = view();
    const market = current.greatPeople();
    const offer = market
      .offers()
      .find((row) => row.cls === cls)
      ?.offers.find((row) => row.person === person);
    if (!offer) continue;
    const { gold, faith } = offer;
    const eligible = (price: number) =>
      cls === focusClass(people.focus) || value * 1000 >= price * tuning.GP_PATRON_VALUE_PCT!;
    if (
      gold &&
      eligible(gold.total) &&
      gold.total * 100 <=
        (current.management.gold() - people.reserve) * tuning.GP_PATRON_GOLD_SHARE! &&
      purchase({ type: 'PatronizeGreatPerson', civ, person, currency: 'gold' })
    )
      continue;
    const bank = market.faith;
    if (
      faith &&
      eligible(faith.total) &&
      bank > tuning.FAITH_BANK_MAX! &&
      faith.total * 100 <= bank * (100 - tuning.FAITH_RESERVE_PCT!)
    )
      attempt({ type: 'PatronizeGreatPerson', civ, person, currency: 'faith' });
  }
}

function rescuedCities(people: People, city: City, params: Params, turns = 0) {
  const horizon = people.rules.constants.AIWORLD!.GP_RETIRE_REVOLT_TURNS!;
  return loyaltyGain(people, city, params, turns).filter(
    ({ turnsToRevolt, value, change, gain }) =>
      turnsToRevolt !== null &&
      turns < turnsToRevolt &&
      turnsToRevolt <= horizon &&
      Math.ceil((value + turns * change.total + 10 * gain) / -change.total) > horizon,
  );
}

function retirement(people: People, person: GreatPersonId, unit: Unit, domain: string) {
  const { rules } = people;
  const tuning = rules.constants.AIWORLD!;
  const units = domainUnits(people, domain);
  const era = (id: unknown) => (typeof id === 'string' ? number(rules.records[id]?.eraIndex) : 0);
  const first = era(rules.records[person]?.era);
  const last = first + rules.constants.GP!.GP_AURA_ERA_SPAN!;
  if (
    units.length &&
    2 * units.filter(({ type }) => era(rules.records[type]?.era) > last).length >= units.length
  )
    return true;
  return grants(people, person).some(([kind, params]) => {
    if (kind === 'promote')
      return (
        domainUnits(people, params.domain).filter(
          ({ tile }) => people.distance(unit.tile, tile) <= rules.constants.GP!.GP_EFFECT_RANGE!,
        ).length >= tuning.GP_RETIRE_PROMOTE_UNITS!
      );
    const city = people.cityAt(unit.tile);
    return kind === 'loyalty' && city && rescuedCities(people, city, params).length > 0;
  });
}

function loyaltyRetirement(people: People, person: GreatPersonId, unit: Unit) {
  const loyalty = grants(people, person).find(([kind]) => kind === 'loyalty');
  if (!loyalty) return;
  const horizon = people.rules.constants.AIWORLD!.GP_RETIRE_REVOLT_TURNS!;
  const reachable = people.reachable(unit);
  return people
    .targets(person)
    .flatMap((city) => {
      if (!rescuedCities(people, city, loyalty[1]).length) return [];
      const goals = people.cityTiles.get(city.id) ?? [city.tile];
      const here = goals.includes(unit.tile);
      const direct = goals
        .flatMap((tile) => reachable.get(tile) ?? [])
        .sort((a, b) => b.left - a.left)[0];
      const route = here || direct ? null : people.route(unit, goals, true);
      const step = route?.path
        .filter(({ turn }) => turn === 1)
        .findLast(({ tile }) => reachable.has(tile));
      if (!here && !direct && !step) return [];
      const turns = here ? 0 : direct ? Number(direct.left <= 0) : route!.turns - 1;
      const hostDeadline = people.loyalty.find((entry) => entry.city.id === city.id)?.turnsToRevolt;
      if (hostDeadline != null && turns >= hostDeadline) return [];
      const [risk] = rescuedCities(people, city, loyalty[1], turns)
        .map(({ value, change, gain }) => ({ projected: value + horizon * change.total, gain }))
        .sort((a, b) => a.projected - b.projected || b.gain - a.gain);
      if (!risk) return [];
      return [
        {
          city,
          ...risk,
          turns,
          here,
          path: here ? undefined : (direct?.path ?? (step && reachable.get(step.tile)?.path)),
        },
      ];
    })
    .sort(
      (a, b) =>
        a.projected - b.projected ||
        a.turns - b.turns ||
        b.gain - a.gain ||
        Number(b.here) - Number(a.here) ||
        a.city.id - b.city.id,
    )[0];
}

export function useGreatPeople(civ: number, view: () => View, attempt: Attempt) {
  for (const { unit: original, person } of view().greatPeople().people) {
    const people = view().greatPeople();
    const unit = people.units.find(({ id }) => id === original.id);
    if (!unit || unit.moves <= 0) continue;
    const row = people.rules.records[person]!;
    const domain = people.rules.records[String(row.class)]?.aura;
    const activate = { type: 'ActivateGreatPerson', civ, unit: unit.id } as const;
    const aura = typeof domain === 'string';
    const rescue = aura && loyaltyRetirement(people, person, unit);
    if (rescue) {
      if (rescue.path?.length) attempt({ type: 'MoveUnit', civ, unit: unit.id, path: rescue.path });
      const after = view().greatPeople();
      const moved = after.units.find(({ id }) => id === unit.id);
      if (moved && moved.moves > 0 && after.cityAt(moved.tile)?.id === rescue.city.id)
        attempt(activate);
      continue;
    }
    const retiring = aura && retirement(people, person, unit, domain);
    if (retiring && attempt(activate)) continue;
    if (aura && !retiring) {
      const units = domainUnits(people, domain).filter(({ id }) => id !== unit.id);
      const assigned = units.filter(({ id }) => people.operation?.units.includes(id));
      const group = assigned.length ? assigned : largestGroup(people, units);
      if (!group.length) continue;
      const rank = (tile: number) => [
        Number(people.enemies.some((enemy) => people.distance(tile, enemy.tile) <= 1)),
        -group.filter((other) => people.distance(tile, other.tile) <= 1).length,
        Math.min(...group.map((other) => people.distance(tile, other.tile))),
      ];
      const [best] = [
        [unit.tile, [] as number[]] as const,
        ...[...people.reachable(unit)].map(([tile, path]) => [tile, path.path] as const),
      ]
        .map(([tile, path]) => ({ tile, path, rank: rank(tile) }))
        .sort(
          (a, b) =>
            a.rank[0]! - b.rank[0]! ||
            a.rank[1]! - b.rank[1]! ||
            a.rank[2]! - b.rank[2]! ||
            a.path.length - b.path.length ||
            a.tile - b.tile,
        );
      if (best?.path.length) attempt({ type: 'MoveUnit', civ, unit: unit.id, path: best.path });
      const after = view().greatPeople();
      const moved = after.units.find(({ id }) => id === unit.id);
      if (moved && retirement(after, person, moved, domain)) attempt(activate);
      continue;
    }
    if ((row.site as { kind: string }).kind === 'anywhere') {
      attempt(activate);
      continue;
    }
    const reachable = people.reachable(unit);
    const best = people
      .targets(person)
      .flatMap((city) => {
        const goals = people.cityTiles.get(city.id) ?? [city.tile];
        const current = goals.includes(unit.tile);
        const direct = goals
          .flatMap((tile) => reachable.get(tile) ?? [])
          .sort((a, b) => b.left - a.left)[0];
        const route = current || direct ? null : people.route(unit, goals);
        if (!current && !direct && !route) return [];
        const end = route?.path
          .filter(({ turn }) => turn === 1)
          .findLast(({ tile }) => reachable.has(tile));
        if (!current && !direct && !end) return [];
        const score =
          row.class === 'gp.great_engineer'
            ? Math.max(
                0,
                ...people.wonders
                  .filter((site) => site.city === city.id)
                  .map(({ remaining }) => remaining),
              )
            : grantValue(people, person, city, city.tile);
        return [
          {
            city,
            score,
            turns: current ? 0 : (route?.turns ?? 1),
            path: direct?.path ?? (end ? reachable.get(end.tile)?.path : undefined),
          },
        ];
      })
      .sort((a, b) => b.score - a.score || a.turns - b.turns || a.city.id - b.city.id)[0];
    if (!best) continue;
    if (best.path?.length) attempt({ type: 'MoveUnit', civ, unit: unit.id, path: best.path });
    if (
      view()
        .greatPeople()
        .units.some(
          ({ id, tile }) => id === unit.id && people.cityTiles.get(best.city.id)?.includes(tile),
        )
    )
      attempt(activate);
  }
}

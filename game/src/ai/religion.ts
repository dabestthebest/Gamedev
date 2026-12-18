import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Religion = ReturnType<View['religionPlanning']>;
type Site = Religion['sites'][number];
type Numbers = GameState['ai'][number]['numbers'];
type Attempt = (command: Command | undefined) => boolean;
type Purchase = Extract<Command, { type: 'PurchaseItem' }>;
type BuildingPurchase = Purchase & { item: Extract<Purchase['item'], { kind: 'building' }> };

const missionary = 'unit.missionary';
const assignmentKey = (unit: number) => `missionary.target.${unit}`;

function internalMissionaryQuota(cities: number, citiesPerMissionary: number) {
  return Math.floor(cities / citiesPerMissionary);
}

function targets(
  current: Religion,
  external: boolean,
  range: number,
  strength?: number,
  visible?: ReadonlySet<number>,
) {
  const religion = current.religion;
  if (!religion) return [];
  return current.sites.filter(
    (site) =>
      site.internal !== external &&
      site.allowed &&
      !site.immune &&
      site.majority !== religion &&
      (!external ||
        ((!visible || visible.has(site.tile)) &&
          site.flips(religion, strength) &&
          current.sites.filter(
            (source) =>
              source.majority === religion &&
              (source.internal || !visible || visible.has(source.tile)) &&
              current.distance(source.tile, site.tile) <= range,
          ).length >= 2)),
  );
}

function chooseMission(
  current: Religion,
  from: number,
  sites: Site[],
  strength = 100,
  unit?: number,
  removed?: number,
) {
  if (!current.religion) return;
  const religion = current.religion;
  return sites
    .flatMap((site) => {
      const route = current.route(from, site.tile, unit, removed);
      if (!route) return [];
      const arrivalStrength = strength - route.attrition;
      return arrivalStrength > 0 && (site.internal || site.flips(religion, arrivalStrength))
        ? [{ site, route }]
        : [];
    })
    .sort((a, b) => a.route.turns - b.route.turns || a.site.id - b.site.id)[0];
}

function purchases(view: View) {
  return view
    .legal()
    .filter(
      (command): command is Purchase =>
        command.type === 'PurchaseItem' && command.currency === 'faith',
    );
}

export function spendFaith(civ: number, view: () => View, numbers: Numbers, attempt: Attempt) {
  if (!view().cities.length) return;
  const { records, constants, order } = view().automation.rules;
  const tuning = constants.AIWORLD!;
  const rel = constants.REL!;
  const range = rel.PRESSURE_RANGE!;
  const read = () => view().religionPlanning();
  const affordable = (price: number, current: Religion) =>
    price * 100 <= current.faith * (100 - tuning.FAITH_RESERVE_PCT!);

  const opening = read();
  const prophet =
    opening.faith > 0 &&
    view()
      .legal()
      .find((command) => {
        if (
          command.type !== 'PatronizeGreatPerson' ||
          command.currency !== 'faith' ||
          records[command.person]?.class !== 'gp.great_prophet'
        )
          return false;
        return opening.prophetPrice(command.person).missing <= tuning.PROPHET_PATRON_MAX_MISSING!;
      });
  if (prophet && attempt(prophet)) attempt(view().religionChoice());

  for (const { city, price } of read().inquisition.toSorted((a, b) => a.city - b.city))
    if (affordable(price, read())) attempt({ type: 'LaunchInquisition', civ, city });
  if (affordable(rel.ENHANCE_COST!, read())) attempt(view().religionChoice(true));

  const reserved = new Set<number>();
  const assignedUnits = new Set<number>();
  let current = read();
  const living = new Set(current.missionaries.map(({ unit }) => assignmentKey(unit.id)));
  for (const key of Object.keys(numbers))
    if (key.startsWith('missionary.target.') && !living.has(key)) delete numbers[key];

  const assign = (external: boolean) => {
    if (!current.religion) return;
    const all = targets(current, external, range);
    const need = current.sites.filter(
      ({ internal, majority }) => internal && majority !== current.religion,
    ).length;
    let remaining = external
      ? all.length
      : internalMissionaryQuota(need, tuning.MISSIONARY_PER_CITIES!);
    const eligible = current.missionaries.filter(
      ({ religion, unit }) => religion === current.religion && !assignedUnits.has(unit.id),
    );
    for (const { unit, strength } of eligible) {
      const sites = targets(current, external, range, strength);
      const preferred = sites.find(({ id }) => id === numbers[assignmentKey(unit.id)]);
      if (
        !preferred ||
        reserved.has(preferred.id) ||
        remaining <= 0 ||
        !chooseMission(current, unit.tile, [preferred], strength, unit.id)
      )
        continue;
      reserved.add(preferred.id);
      assignedUnits.add(unit.id);
      remaining--;
    }
    for (const { unit, strength } of eligible) {
      if (remaining <= 0) break;
      if (assignedUnits.has(unit.id)) continue;
      const sites = targets(current, external, range, strength).filter(
        ({ id }) => !reserved.has(id),
      );
      const next = chooseMission(current, unit.tile, sites, strength, unit.id);
      if (!next) continue;
      numbers[assignmentKey(unit.id)] = next.site.id;
      reserved.add(next.site.id);
      assignedUnits.add(unit.id);
      remaining--;
    }
    while (remaining > 0 && current.faith > 0) {
      const available = all.filter(({ id }) => !reserved.has(id));
      if (!available.length) break;
      const candidates = (commands: Purchase[], removed?: number, sites = available) =>
        commands
          .flatMap((command) => {
            const source = current.sites.find(({ id }) => id === command.city);
            if (
              command.item.kind !== 'unit' ||
              command.item.id !== missionary ||
              !source ||
              source.majority !== current.religion ||
              !affordable(current.price(command), current)
            )
              return [];
            const spawn = current.missionarySpawn(source.id, removed);
            if (spawn === undefined) return [];
            const next = chooseMission(current, spawn, sites, undefined, undefined, removed);
            return next ? [{ command, ...next }] : [];
          })
          .sort(
            (a, b) =>
              a.route.turns - b.route.turns ||
              a.command.city - b.command.city ||
              a.site.id - b.site.id,
          );
      let selected = candidates(purchases(view())).find(({ command }) => attempt(command));
      if (!selected) {
        for (const { unit, religion } of current.missionaries) {
          if (religion === current.religion) continue;
          const commands = current.replacementPurchases(unit.id);
          if (!commands.length) continue;
          const sites = external
            ? targets(current, true, range, undefined, current.visibleWithout(unit.id)).filter(
                ({ id }) => !reserved.has(id),
              )
            : available;
          const replacement = candidates(commands, unit.id, sites)[0];
          if (!replacement || !attempt({ type: 'DisbandUnit', civ, unit: unit.id })) continue;
          if (attempt(replacement.command)) selected = replacement;
          break;
        }
      }
      if (!selected) break;
      const before = new Set(current.missionaries.map(({ unit }) => unit.id));
      current = read();
      const created = current.missionaries.find(({ unit }) => !before.has(unit.id));
      if (!created) break;
      numbers[assignmentKey(created.unit.id)] = selected.site.id;
      reserved.add(selected.site.id);
      assignedUnits.add(created.unit.id);
      remaining--;
    }
  };

  const buildings = (worship: boolean) => {
    if (current.faith === 0) return;
    const opts = purchases(view())
      .filter((cmd): cmd is BuildingPurchase => {
        if (cmd.item.kind !== 'building') return false;
        const row = records[cmd.item.id];
        const belief = row?.belief;
        if (worship) return typeof belief === 'string' && records[belief]?.class === 'worship';
        return (
          cmd.item.id === 'bld.shrine' ||
          cmd.item.id === 'bld.temple' ||
          current.jesuitBuilding(cmd.city, row?.district)
        );
      })
      .sort(
        (a, b) =>
          (order.bld ?? []).indexOf(a.item.id) - (order.bld ?? []).indexOf(b.item.id) ||
          a.city - b.city,
      );
    for (const command of opts) {
      current = read();
      if (affordable(current.price(command), current)) attempt(command);
    }
  };
  assign(false);
  buildings(true);
  assign(true);
  buildings(false);
  for (const { unit } of current.missionaries) {
    const key = assignmentKey(unit.id);
    if (!assignedUnits.has(unit.id)) delete numbers[key];
  }
}

export function moveMissionaries(
  civ: number,
  view: () => View,
  numbers: Numbers,
  attempt: Attempt,
) {
  if (!Object.keys(numbers).some((key) => key.startsWith('missionary.target.'))) return;
  const range = view().automation.rules.constants.REL!.PRESSURE_RANGE!;
  for (const { unit } of view().religionPlanning().missionaries) {
    const city = numbers[assignmentKey(unit.id)];
    if (city === undefined) continue;
    const current = view().religionPlanning();
    const carried = current.missionaries.find((entry) => entry.unit.id === unit.id);
    if (!carried || carried.unit.moves <= 0 || carried.religion !== current.religion) continue;
    const site = current.sites.find(({ id }) => id === city);
    if (!site || !targets(current, !site.internal, range, carried.strength).includes(site))
      continue;
    const spread = { type: 'SpreadReligion', civ, unit: unit.id, city } as const;
    if (current.distance(unit.tile, site.tile) <= 1) {
      attempt(spread);
      continue;
    }
    const mission = chooseMission(current, unit.tile, [site], carried.strength, unit.id);
    const path = mission?.route.path.filter(({ turn }) => turn === 1).map(({ tile }) => tile);
    if (
      path?.length &&
      attempt({ type: 'MoveUnit', civ, unit: unit.id, path }) &&
      current.distance(path.at(-1)!, site.tile) <= 1
    )
      attempt(spread);
  }
}

import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Command } from '#rules/api.ts';
import type { aiView } from './view.ts';

export function planBarbarians(
  civ: number,
  view: () => ReturnType<typeof aiView>,
  attempt: (command: Command) => boolean,
) {
  const initial = view().raids!;
  const { width, constants } = initial;
  const axial = (tile: number) => toAxial(tileOffset(tile, width));
  const distance = (a: number, b: number) => hexDistance(axial(a), axial(b));
  const range = initial.tuning?.RAIDER_RANGE ?? 6;
  const ranged = (type: string) =>
    ['uclass.ranged', 'uclass.siege', 'uclass.naval_ranged'].includes(
      String(initial.type(type)?.class),
    );
  const order = initial
    .ownUnits()
    .sort((a, b) => Number(ranged(b.type)) - Number(ranged(a.type)) || a.id - b.id);
  const hitTiles = new Set<number>();
  for (const { id } of order) {
    const current = view();
    const raids = current.raids!;
    const unit = raids.ownUnit(id);
    if (!unit || raids.camps().some(({ guard }) => guard === id)) continue;
    const home = raids.home(id);
    const homeTile =
      home?.kind === 'camp' ? home.tile : home ? raids.cityTile(home.city) : undefined;
    const naval = raids.type(unit.type)?.domain === 'naval';
    const coastalRaid = raids.type(unit.type)?.class === 'uclass.naval_melee';
    const inRange = (tile: number) => distance(tile, homeTile ?? unit.tile) <= range;
    const reachable = [...raids.reachable(id)].sort(
      ([a, x], [b, y]) => x.path.length - y.path.length || a - b,
    );
    const paths = reachable.filter(([tile]) => inRange(tile));
    const move = (path: number[]) => attempt({ type: 'MoveUnit', civ, unit: id, path });
    const toward = (target: number, radius: number, candidates = paths) => {
      const from = distance(unit.tile, target);
      if (from <= radius) return false;
      const best = candidates
        .filter(([tile]) => distance(tile, target) < from)
        .sort(
          ([a], [b]) =>
            Math.max(radius, distance(a, target)) - Math.max(radius, distance(b, target)),
        )[0];
      return best ? move(best[1].path) : false;
    };
    const camps = raids.camps();
    const headHome = (tile: number, exact: boolean) => {
      const goals = exact ? [tile] : [tile, ...raids.neighbours(tile)];
      if (goals.includes(unit.tile)) return false;
      const from = homeTile === undefined ? 0 : distance(unit.tile, homeTile);
      const homeward = (end: number) =>
        inRange(end) || (homeTile !== undefined && distance(end, homeTile) < from);
      const candidates = reachable.filter(([end]) => homeward(end));
      const route = raids.homeRoute(unit, goals, homeTile === undefined ? undefined : homeward);
      const next = route?.path.findLast(
        ({ tile, turn }) => turn === 1 && candidates.some(([end]) => tile === end),
      );
      const path = candidates.find(([end]) => end === next?.tile)?.[1].path;
      return path ? move(path) : false;
    };
    const back = () => {
      if (homeTile !== undefined) {
        const exact =
          home?.kind === 'camp' &&
          camps.some(({ tile, guard }) => tile === homeTile && guard === null);
        return headHome(homeTile, !naval && exact);
      }
      const camp = camps
        .filter(
          ({ guard, tile }) =>
            guard === null &&
            (!naval ||
              raids.neighbours(tile).some((near) => raids.tile(near)?.terrain === 'ter.coast')),
        )
        .sort(
          (a, b) => distance(unit.tile, a.tile) - distance(unit.tile, b.tile) || a.tile - b.tile,
        )[0];
      return camp ? headHome(camp.tile, !naval) : false;
    };
    const legal = current.legal();
    const pillage = () => {
      const now = view()
        .legal()
        .find((cmd) => cmd.type === 'Pillage' && cmd.unit === id && inRange(cmd.tile));
      if (now) return attempt(now);
      const site = paths.find(
        ([tile, { left }]) =>
          left > 0 &&
          (naval ? (coastalRaid ? raids.neighbours(tile) : []) : [tile]).some(
            (at) => inRange(at) && raids.canRaid(at),
          ),
      );
      if (!site || !move(site[1].path)) return false;
      const shifted = view()
        .legal()
        .find((cmd) => cmd.type === 'Pillage' && cmd.unit === id && inRange(cmd.tile));
      if (shifted) attempt(shifted);
      return true;
    };
    if (unit.hp < (raids.tuning?.BARB_PILLAGE_HP ?? 50)) {
      if (!pillage()) back();
      continue;
    }
    const enemies = raids
      .visibleUnits()
      .filter(
        (enemy) =>
          enemy.owner !== civ &&
          (!naval || enemy.type !== 'unit.trader' || raids.canPlunderTrader(enemy)),
      );
    const cities = raids.visibleCities().filter(({ owner }) => owner !== civ);
    const threats = enemies.filter(({ type }) => {
      const row = raids.type(type);
      return typeof row?.class === 'string' && raids.type(row.class)?.military === true;
    });
    const navalPrize = (tile: number) =>
      naval &&
      enemies.some(
        (enemy) => enemy.tile === tile && (enemy.embarked || enemy.type === 'unit.trader'),
      );
    const captures = paths
      .filter(
        ([tile]) =>
          enemies.some((enemy) => enemy.tile === tile && (naval || enemy.type !== 'unit.trader')) &&
          !threats.some((enemy) => enemy.tile === tile) &&
          !cities.some((city) => city.tile === tile),
      )
      .sort(([a], [b]) => Number(navalPrize(b)) - Number(navalPrize(a)));
    if (captures.some(([, { path }]) => move(path))) continue;
    const attacks = legal
      .flatMap((command) => {
        if (
          (command.type !== 'MeleeAttack' && command.type !== 'RangedAttack') ||
          command.unit !== id ||
          !current.visible(command.target) ||
          !inRange(command.target)
        )
          return [];
        const city = cities.find(({ tile }) => tile === command.target);
        const target = enemies.find(
          ({ tile, type }) => tile === command.target && type !== 'unit.trader',
        );
        if (city?.hp === 0 && command.type === 'MeleeAttack')
          return [{ command, score: constants?.CAPTURE_SCORE ?? 10000 }];
        const preview = raids.predict(command)?.expected;
        if (
          !preview ||
          preview.defender.damage < preview.attacker.damage ||
          preview.attacker.hpAfter === 0
        )
          return [];
        if (city && (command.type !== 'MeleeAttack' || preview.defender.hpAfter !== 0)) return [];
        const score = city
          ? 130 -
            Math.trunc(city.hp / 4) +
            15 * raids.ownUnits().filter(({ tile }) => distance(tile, command.target) <= 2).length -
            5 * threats.filter(({ tile }) => distance(tile, command.target) <= 2).length
          : 200 -
            (target?.hp ?? 100) +
            preview.defender.damage -
            preview.attacker.damage +
            (preview.defender.hpAfter === 0 ? 100 : 0) +
            (hitTiles.has(command.target) ? 30 : 0) +
            (naval && target?.embarked ? 10000 : 0);
        return score > (constants?.ATTACK_MIN_SCORE ?? 30) ? [{ command, score }] : [];
      })
      .sort((a, b) => b.score - a.score || a.command.target - b.command.target);
    if (
      attacks.some(({ command }) => {
        if (!attempt(command)) return false;
        hitTiles.add(command.target);
        return true;
      })
    )
      continue;
    if (pillage()) continue;
    const seenImprovements = new Set<number>();
    const frontier = [unit.tile];
    for (const tile of frontier) {
      if (current.visible(tile) && inRange(tile) && !seenImprovements.has(tile)) {
        seenImprovements.add(tile);
        frontier.push(...raids.neighbours(tile));
      }
    }
    const target = [
      ...new Set([
        ...enemies.map(({ tile }) => tile),
        ...cities.map(({ tile }) => tile),
        ...[...seenImprovements].filter(raids.canRaid),
      ]),
    ]
      .filter(inRange)
      .sort((a, b) => distance(unit.tile, a) - distance(unit.tile, b) || a - b)[0];
    if (target === undefined || !toward(target, 0)) back();
  }
}

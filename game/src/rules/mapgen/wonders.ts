import { int, rngFor, shuffle } from '#core/rng.ts';
import { isLand, isPassableLand, neighbours } from '#rules/map/selectors.ts';
import type { NaturalWonderId } from '#rules/state/ids.ts';
import type { MapState, Tile } from '#rules/state/types.ts';
import { distance } from './placement.ts';

export function placeWonders(map: MapState, sites: number[], seed: string, attempt: number) {
  const rng = rngFor(seed, 'map', 'wonders', attempt);
  const ids: NaturalWonderId[] = [
    'nw.mount_kilimanjaro',
    'nw.torres_del_paine',
    'nw.great_barrier_reef',
    'nw.matterhorn',
    'nw.crater_lake',
    'nw.cerro_de_potosi',
    'nw.uluru',
  ];
  const order = shuffle(rng, ids);
  const result: Record<NaturalWonderId, number[]> = {};
  const placed: number[] = [];
  const grass = (t: Tile) => t.terrain === 'ter.grassland' || t.terrain === 'ter.plains';
  const near = (i: number) => neighbours({ map }, i);
  const nextTo = (i: number, t: (tile: Tile) => boolean) => near(i).some((j) => t(map.tiles[j]!));
  const dry = (i: number) => isPassableLand({ map }, i);
  const limit = map.starts.length + 1;
  let spacing = 0;
  function eligible(id: NaturalWonderId, i: number) {
    const t = map.tiles[i]!;
    switch (id) {
      case 'nw.mount_kilimanjaro':
        return (
          grass(t) &&
          t.relief === 'flat' &&
          !nextTo(i, (u) => u.relief === 'mountain' || !!u.naturalWonder) &&
          near(i).filter(dry).length >= 4
        );
      case 'nw.torres_del_paine':
        return grass(t) && t.relief !== 'mountain';
      case 'nw.great_barrier_reef':
        return t.terrain === 'ter.coast' && !t.feature && near(i).some((j) => isLand({ map }, j));
      case 'nw.matterhorn':
        return (
          isLand({ map }, i) &&
          t.terrain !== 'ter.snow' &&
          (t.relief === 'hills' || (t.relief === 'flat' && nextTo(i, (u) => u.relief === 'hills')))
        );
      case 'nw.crater_lake':
        return (
          dry(i) &&
          t.relief === 'flat' &&
          t.terrain !== 'ter.desert' &&
          t.terrain !== 'ter.snow' &&
          near(i).length === 6 &&
          near(i).every((j) => isLand({ map }, j))
        );
      case 'nw.cerro_de_potosi':
        return t.relief === 'hills' || (t.relief === 'flat' && t.terrain === 'ter.plains');
      case 'nw.uluru':
        return (
          t.relief === 'flat' &&
          t.terrain === 'ter.desert' &&
          near(i).filter(
            (j) =>
              dry(j) &&
              (map.tiles[j]!.terrain !== 'ter.desert' ||
                map.tiles[j]!.feature === 'feat.floodplains'),
          ).length >= 3
        );
    }
  }
  for (const min of [8, 6])
    for (const id of order) {
      if (result[id] || Object.keys(result).length === limit) continue;
      const pair = id === 'nw.great_barrier_reef' || id === 'nw.torres_del_paine';
      const legal = (i: number) =>
        eligible(id, i) &&
        !map.tiles[i]!.rivers &&
        !map.tiles[i]!.naturalWonder &&
        map.starts.every((s) => distance(map, i, s) >= 6) &&
        sites.every((s) => distance(map, i, s) >= 3) &&
        placed.every((s) => distance(map, i, s) >= min);
      const candidates = map.tiles
        .flatMap((_, i) =>
          legal(i)
            ? pair
              ? near(i)
                  .filter((j) => j > i && legal(j))
                  .map((j) => [i, j])
              : [[i]]
            : [],
        )
        .filter((tiles) => {
          const adjacent = new Set(tiles.flatMap(near).filter((j) => !tiles.includes(j) && dry(j)));
          return adjacent.size >= (id === 'nw.torres_del_paine' ? 5 : 3);
        });
      if (!candidates.length) continue;
      const fair = (tiles: number[]) => {
        const nearest = map.starts
          .map((s) => Math.min(...tiles.map((i) => distance(map, s, i))))
          .sort((a, b) => a - b);
        return nearest[1]! - nearest[0]! <= 4;
      };
      const preferred = candidates.filter(fair);
      const choice = (preferred.length ? preferred : candidates)
        .map((tiles) => ({
          tiles,
          score:
            100 * Math.min(10, ...tiles.flatMap((i) => placed.map((s) => distance(map, i, s)))) +
            int(rng, 0, 99),
        }))
        .sort((a, b) => b.score - a.score || a.tiles[0]! - b.tiles[0]!)[0]!.tiles;
      if (min === 6 && choice.some((i) => placed.some((j) => distance(map, i, j) < 8))) spacing++;
      result[id] = choice;
      placed.push(...choice);
      for (const i of choice) {
        const t = map.tiles[i]!;
        t.naturalWonder = id;
        t.feature = null;
        if (id === 'nw.crater_lake') {
          t.terrain = 'ter.lake';
          t.landmass = 0;
          t.waterBody = 1 + Math.max(...map.tiles.map((tile) => tile.waterBody));
        }
        if (id === 'nw.mount_kilimanjaro' || id === 'nw.matterhorn' || id === 'nw.cerro_de_potosi')
          t.relief = 'mountain';
        if (id === 'nw.torres_del_paine') t.relief = 'flat';
      }
    }
  return { naturalWonders: result, spacing };
}

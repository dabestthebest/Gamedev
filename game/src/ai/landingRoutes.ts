export function landingRoutes(
  ports: readonly number[],
  neighbours: (tile: number) => readonly number[],
  distance: (a: number, b: number) => number,
  water: (tile: number) => boolean,
  coast: (tile: number) => boolean,
  maxWater: number,
  radius: number,
) {
  return (target: number) => {
    const beaches = new Set<number>();
    const frontier = new Set([target]);
    for (const tile of frontier)
      if (distance(tile, target) < radius) for (const next of neighbours(tile)) frontier.add(next);
    for (const tile of frontier) if (tile !== target && coast(tile)) beaches.add(tile);
    const depths = new Map<number, number>();
    for (const beach of beaches)
      for (const tile of neighbours(beach)) if (water(tile)) depths.set(tile, 1);
    for (const [tile, depth] of depths)
      if (depth < maxWater)
        for (const next of neighbours(tile))
          if (water(next) && !depths.has(next)) depths.set(next, depth + 1);
    const choices = ports.flatMap((port) => {
      const length = Math.min(...neighbours(port).map((tile) => depths.get(tile) ?? Infinity));
      return Number.isFinite(length) ? [{ port, length }] : [];
    });
    const best = choices.sort((a, b) => a.length - b.length || a.port - b.port)[0];
    return best && { ...best, depths, beaches };
  };
}

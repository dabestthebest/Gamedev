import { hexRing, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { Effect, EffectTarget } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isImpassable, isWater, neighbours } from '#rules/map/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';

export function lineOfSight(state: Pick<GameState, 'map'>, origin: TileIndex, radius: number) {
  const { width, height, tiles } = state.map;
  const originTile = tiles[origin];
  const visible = new Set<TileIndex>();
  if (!originTile) return visible;
  const eye = Number(originTile.relief === 'hills');
  const center = toAxial(tileOffset(origin, width));
  const blocking = (i: TileIndex) => {
    if (isWater(state, i)) return 0;
    const tile = tiles[i]!;
    return (
      (isImpassable(state, i) ? 2 : Number(tile.relief === 'hills')) +
      Number(tile.feature === 'feat.woods' || tile.feature === 'feat.rainforest')
    );
  };
  visible.add(origin);
  let previous = new Set([origin]);
  for (let d = 1; d <= radius + 1 && previous.size; d++) {
    const next = new Set<TileIndex>();
    for (const hex of hexRing(center, d)) {
      const i = tileIndex(toOffset(hex), width, height);
      if (i === null) continue;
      const h = blocking(i);
      if (
        d === 1 ||
        neighbours(state, i).some(
          (b) =>
            previous.has(b) &&
            (d <= radius ? blocking(b) <= eye || h > blocking(b) : h > blocking(b) && h > eye),
        )
      ) {
        next.add(i);
        visible.add(i);
      }
    }
    previous = next;
  }
  return visible;
}

function activeEffects(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  target: EffectTarget,
) {
  const unit = target.kind === 'unit' ? state.units[target.unit] : undefined;
  const definition = unit && ctx.rules.records[unit.type];
  return collectEffects(state, ctx, target, {
    providers: [(state, ctx, target) => ctx.providedEffects?.(state, ctx, target) ?? []],
    testCondition: ({ kind, params }) => {
      if (!unit) return false;
      if (kind === 'self.class')
        return Array.isArray(params.in) && params.in.some((id) => id === definition?.class);
      if (kind === 'self.embarked') return unit.embarked;
      return false;
    },
    content: () => {
      if (!unit) return [];
      const sources = [
        { kind: 'uniqueUnit' as const, id: unit.type },
        ...unit.promotions.map((id) => ({ kind: 'promotion' as const, id })),
      ];
      return sources.flatMap((source) => {
        const effects = ctx.rules.records[source.id]?.effects as Effect[] | undefined;
        return (effects ?? []).map((effect) => ({
          effect,
          source: { ...source, civ: unit.owner, city: null },
        }));
      });
    },
  }).filter(({ effect }) => {
    if (!unit || effect.kind !== 'sight.flat') return true;
    const { classes, units, domain, military } = effect.params;
    const unitClass = definition?.class;
    return (
      (!Array.isArray(classes) || classes.some((id) => id === unitClass)) &&
      (!Array.isArray(units) ||
        units.some((id) => id === unit.type || id === definition?.replaces)) &&
      (domain === undefined || domain === definition?.domain) &&
      (military === undefined ||
        (typeof unitClass === 'string' && military === ctx.rules.records[unitClass]?.military))
    );
  });
}

export function computeVisible(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const visible = new Set<TileIndex>();
  const own = state.civs[civ];
  if (!own?.alive) return visible;
  function addArea(tiles: Iterable<TileIndex>) {
    for (const tile of tiles) visible.add(tile);
  }
  function addTerritory(owner: CivId) {
    state.map.tiles.forEach((tile, i) => {
      if (tile.owner === owner) addArea([i, ...neighbours(state, i)]);
    });
  }
  function addUnits(owner: CivId) {
    for (const unit of Object.values(state.units)) {
      if (unit.owner !== owner) continue;
      const sight = ctx.rules.records[unit.type]?.sight;
      const base = typeof sight === 'number' ? sight : 1;
      const bonus = unit.embarked
        ? 0
        : activeEffects(state, ctx, { kind: 'unit', unit: unit.id }).reduce(
            (sum, { effect }) =>
              sum +
              (effect.kind === 'sight.flat' && typeof effect.params.amount === 'number'
                ? effect.params.amount
                : 0),
            0,
          );
      addArea(
        lineOfSight(
          state,
          unit.tile,
          unit.embarked
            ? (ctx.rules.constants.UNIT?.EMBARKED_SIGHT ?? 2)
            : Math.max(1, base + bonus),
        ),
      );
    }
  }
  addTerritory(civ);
  addUnits(civ);
  if (own.kind === 'barbarian')
    for (const camp of Object.values(state.world.camps)) {
      addArea(lineOfSight(state, camp.tile, ctx.rules.constants.MAP?.CAMP_SIGHT ?? 2));
    }
  for (const { effect } of activeEffects(state, ctx, { kind: 'civ', civ })) {
    const { giver, extent } = effect.params;
    if (
      effect.kind !== 'vision.grant' ||
      effect.scope !== 'civ' ||
      typeof giver !== 'number' ||
      !state.civs[giver]?.alive
    )
      continue;
    if (extent === 'territory' || extent === 'full') addTerritory(giver);
    if (extent === 'full') addUnits(giver);
  }
  return visible;
}

import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isPassable, isWater, neighbours, riverBetween } from '#rules/map/selectors.ts';
import type { CivId, UnitId } from '#rules/state/ids.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import { ownCityCenter, ownHarbor } from './naval.ts';

export { canEmbark, canEnterOcean } from './naval.ts';
export { atWar } from './zoc.ts';

const borderPair = (state: Readonly<GameState>, a: CivId, b: CivId) =>
  state.diplomacy.pairs[`${Math.min(a, b)}:${Math.max(a, b)}`];

export const peacefulPassage = (state: Readonly<GameState>, owner: CivId, mover: CivId) =>
  Boolean(
    borderPair(state, owner, mover)?.alliance ||
    state.diplomacy.views[`${owner}>${mover}`]?.openBorders,
  );

export function canEnterTerritory(
  state: Readonly<GameState>,
  civ: CivId,
  owner: CivId | null,
  religious = false,
) {
  if (owner === null || owner === civ || state.civs[owner]?.kind !== 'major') return true;
  const pair = borderPair(state, civ, owner);
  return Boolean(
    state.civs[civ]?.kind === 'barbarian' ||
    state.civs[civ]?.kind === 'freeCities' ||
    (pair?.met != null &&
      (pair.status === 'war' || religious || peacefulPassage(state, owner, civ))),
  );
}

const rough = ['feat.woods', 'feat.rainforest', 'feat.marsh'];
const eras = [
  'era.ancient',
  'era.classical',
  'era.medieval',
  'era.renaissance',
  'era.industrial',
  'era.modern',
];

export function stepCost(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  id: UnitId,
  from: TileIndex,
  to: TileIndex,
  moves?: number,
) {
  const unit = state.units[id];
  if (!unit || !isPassable(state, to) || !neighbours(state, from).includes(to)) return null;
  const { map } = state;
  const a = map.tiles[from]!;
  const b = map.tiles[to]!;
  const water = isWater(state, to);
  const fromWater = isWater(state, from);
  const landStep = !water && !fromWater;
  const constants = ctx.rules.constants.TILE;
  const terrainCost = (terrain: string) => Number(ctx.rules.records[terrain]?.moveCost ?? 4);
  if (ctx.rules.records[unit.type]?.domain === 'naval')
    return breakdown('Q4', [
      breakdownPart('move.base', water ? (constants?.MOVE_COST_WATER ?? 4) : 4),
    ]);
  if (water !== fromWater) {
    const coast =
      ownCityCenter(state, unit.owner, water ? from : to) ||
      ownHarbor(state, unit.owner, water ? to : from);
    const left = moves ?? unit.moves;
    const cost = coast ? Math.min(left, ctx.rules.constants.UNIT?.EMBARK_PORT_COST ?? 4) : left;
    return breakdown('Q4', [breakdownPart('move.base', cost)]);
  }
  const base = breakdownPart(
    'move.base',
    water
      ? (constants?.MOVE_COST_WATER ?? terrainCost(b.terrain))
      : (constants?.MOVE_COST_BASE ?? terrainCost(b.terrain)),
  );
  if (!landStep) return breakdown('Q4', [base]);
  const effects = collectEffects(
    state,
    ctx,
    { kind: 'unit', unit: id },
    {
      providers: [(s, c, target) => c.providedEffects?.(s, c, target) ?? []],
      content: () =>
        unit.promotions.flatMap((promotion) => {
          const entries = ctx.rules.records[promotion]?.effects as Effect[] | undefined;
          return (entries ?? []).map((effect) => ({
            effect,
            source: { kind: 'promotion' as const, id: promotion, civ: unit.owner, city: null },
          }));
        }),
      testCondition: () => false,
    },
  );
  function term(label: string, what: string, amount: number) {
    const ignore = effects.find(
      ({ effect }) => effect.kind === 'moves.ignoreTerrain' && effect.params.what === what,
    );
    return ignore
      ? breakdownPart(ignore.source.id, 0, 'add', ignore.source)
      : breakdownPart(label, amount);
  }
  const parts = [base];
  if (b.relief === 'hills')
    parts.push(term('move.hills', 'hills', constants?.MOVE_COST_HILLS ?? terrainCost('ter.hills')));
  if (b.feature && rough.includes(b.feature))
    parts.push(
      term(
        'move.feature',
        b.feature.slice(5),
        constants?.MOVE_COST_FEATURE ?? terrainCost(b.feature),
      ),
    );
  const river = riverBetween(state, from, to)
    ? term('move.river', 'river', constants?.MOVE_COST_RIVER ?? 8)
    : null;
  if (river) parts.push(river);
  const offRoad = breakdown('Q4', parts);
  if (!a.road || !b.road) return offRoad;
  const civ = state.civs[unit.owner];
  const era =
    civ?.kind === 'major'
      ? Math.max(
          0,
          ...(state.tech.civs[civ.id]?.known ?? []).map((tech) =>
            eras.indexOf(String(ctx.rules.records[tech]?.era)),
          ),
        )
      : eras.indexOf(state.eras.world);
  const tier = era >= 5 ? 4 : era >= 3 ? 3 : era >= 1 ? 2 : 1;
  const roadParts = [
    breakdownPart(
      `move.road.${tier}`,
      constants?.[`ROAD_COST_TIER${tier}`] ?? [4, 4, 2, 1][tier - 1]!,
    ),
  ];
  if (river && tier === 1) roadParts.push(river);
  const road = breakdown('Q4', roadParts);
  return road.total <= offRoad.total ? road : offRoad;
}

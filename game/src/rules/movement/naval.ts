import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isWater, neighbours } from '#rules/map/selectors.ts';
import type { CivId, TechId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { isHalfKnown } from '#rules/tech/selectors.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';

function knows(state: Readonly<GameState>, civ: CivId, tech: TechId) {
  return state.tech.civs[civ]?.known.includes(tech) ?? false;
}

export function canEmbark(state: Readonly<GameState>, unit: Unit) {
  return (
    state.civs[unit.owner]?.kind !== 'barbarian' &&
    ((unit.type === 'unit.builder' && knows(state, unit.owner, 'tech.sailing')) ||
      knows(state, unit.owner, 'tech.shipbuilding'))
  );
}

export function canEnterOcean(state: Readonly<GameState>, unit: Unit, ship: boolean) {
  return state.civs[unit.owner]?.kind === 'barbarian'
    ? ship && isHalfKnown(state, 'tech.navigation')
    : knows(state, unit.owner, 'tech.navigation');
}

export function ownCityCenter(state: Readonly<GameState>, civ: CivId, at: TileIndex) {
  const city = state.cities[state.map.tiles[at]?.city ?? -1];
  return city?.tile === at && city.owner === civ;
}

export function ownCoastalCenter(state: Readonly<GameState>, civ: CivId, at: TileIndex) {
  return (
    ownCityCenter(state, civ, at) && neighbours(state, at).some((tile) => isWater(state, tile))
  );
}

export function ownHarbor(state: Readonly<GameState>, civ: CivId, at: TileIndex) {
  const district = state.districts.byTile[at];
  return (
    !!district?.complete &&
    (district.type === 'dist.harbor' || district.type === 'dist.royal_navy_dockyard') &&
    state.cities[district.city]?.owner === civ
  );
}

export function maxMovement(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, unit: Unit) {
  return movementBreakdown(state, ctx, unit).total;
}

export function movementBreakdown(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  unit: Unit,
) {
  const { rules } = ctx;
  const definition = rules.records[unit.type];
  const tile = state.map.tiles[unit.tile]!;
  const constants = rules.constants.UNIT;
  const base = unit.embarked
    ? knows(state, unit.owner, 'tech.steam_power')
      ? 16
      : knows(state, unit.owner, 'tech.navigation')
        ? 12
        : (constants?.EMBARKED_MOVES_BASE ?? 8)
    : Number(definition?.moves ?? unit.maxMoves) +
      (unit.type === 'unit.heavy_chariot' &&
      !isWater(state, unit.tile) &&
      tile.relief !== 'hills' &&
      !['feat.woods', 'feat.rainforest', 'feat.marsh'].includes(tile.feature ?? '')
        ? (constants?.HEAVY_CHARIOT_FLAT_BONUS ?? 4)
        : 0);
  const effectState =
    state.units[unit.id] === unit
      ? state
      : { ...state, units: { ...state.units, [unit.id]: unit } };
  const effects = collectEffects(
    effectState,
    ctx,
    { kind: 'unit', unit: unit.id },
    {
      content: () => {
        const sources = [
          { kind: 'uniqueUnit' as const, id: unit.type },
          ...unit.promotions.map((id) => ({ kind: 'promotion' as const, id })),
        ];
        return sources.flatMap((source) =>
          ((rules.records[source.id]?.effects ?? []) as Effect[]).map((effect) => ({
            effect,
            source: { ...source, civ: unit.owner, city: null },
          })),
        );
      },
      providers: [(state, ctx, target) => ctx.providedEffects?.(state, ctx, target) ?? []],
      testCondition: ({ kind, params }) =>
        (kind === 'self.embarked' && unit.embarked) ||
        (kind === 'self.class' &&
          Array.isArray(params.in) &&
          params.in.includes(String(definition?.class))),
    },
  );
  const parts = [breakdownPart('move.base', base)];
  if (!unit.embarked && unit.movesBonus > 0)
    parts.push({
      ...breakdownPart('BD_UNIT_TRAINED_BONUS', 4 * unit.movesBonus, 'add'),
      params: { district: 'dist.royal_navy_dockyard' },
    });
  return breakdown('Q4', [
    ...parts,
    ...effects.flatMap(({ effect, source }) => {
      const { amount } = effect.params;
      if (effect.kind !== 'moves.flat' || typeof amount !== 'number') return [];
      const { classes, units, domain, military } = effect.params;
      const unitClass = definition?.class;
      if (
        (Array.isArray(classes) && !classes.some((id) => id === unitClass)) ||
        (Array.isArray(units) &&
          !units.some((id) => id === unit.type || id === definition?.replaces)) ||
        (domain !== undefined && domain !== definition?.domain) ||
        (military !== undefined &&
          (typeof unitClass !== 'string' || military !== rules.records[unitClass]?.military))
      )
        return [];
      if (
        unit.embarked &&
        !effect.when.some(({ kind }) => kind === 'self.embarked') &&
        !(source.kind === 'greatPerson' && source.id === 'gp.great_general')
      )
        return [];
      return [breakdownPart(source.id, amount, 'add', source)];
    }),
  ]);
}

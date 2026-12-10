import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { combatConstant, hostile, standingWalls } from '#rules/combat/cityDefense.ts';
import { damage, defenseBase, naturalTerrainDefense, woundPenalty } from '#rules/combat/math.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { isCoastal, isWater, tileAt } from '#rules/map/selectors.ts';
import type { Unit } from '#rules/state/types.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { isVisible } from '#rules/visibility/selectors.ts';

type Kind = 'landMelee' | 'navalMelee' | 'landRanged' | 'navalRanged' | 'bombard' | 'strike';
type Threat = { tile: number; reach: number; strength: number; kind: Kind };

export function dangerSelector(
  state: Readonly<GameState>,
  civ: number,
  ctx: RulesContext<Ruleset>,
  explored: (tile: number) => boolean,
) {
  const { rules } = ctx;
  const constant = (key: string, fallback: number) => combatConstant(rules, key, fallback);
  const visible = (tile: number) => isVisible(ctx, civ, tile);
  const known = (tile: number) => visible(tile) || explored(tile);
  const threats: Threat[] = [];
  const observedRanged = new Map<number, number>();
  const strikeGarrisons = new Map<number, number>();
  for (const unit of Object.values(state.units)) {
    if (!visible(unit.tile) || !hostile(state, civ, unit.owner)) continue;
    const slot = unitSlot(rules, unit.type);
    if (slot !== 'military' && slot !== 'ship') continue;
    const row = rules.records[unit.type]!;
    if (row.class === 'uclass.ranged' && typeof row.rs === 'number')
      observedRanged.set(unit.owner, Math.max(observedRanged.get(unit.owner) ?? 0, row.rs));
    if (slot === 'military' && !unit.embarked && row.strikeSupport === true)
      strikeGarrisons.set(unit.tile, unit.owner);
    const kind: Kind =
      row.class === 'uclass.siege'
        ? 'bombard'
        : row.class === 'uclass.ranged'
          ? 'landRanged'
          : row.class === 'uclass.naval_ranged'
            ? 'navalRanged'
            : slot === 'ship'
              ? 'navalMelee'
              : 'landMelee';
    const melee = kind === 'landMelee' || kind === 'navalMelee';
    if (unit.embarked && !melee) continue;
    const moves =
      kind === 'bombard' && !unit.promotions.includes('promo.expert_crew')
        ? 0
        : Math.floor(unit.maxMoves / 4);
    const base = kind === 'bombard' ? row.bombard : melee ? row.cs : row.rs;
    if (typeof base !== 'number') continue;
    threats.push({
      tile: unit.tile,
      kind,
      reach: moves + (melee ? 1 : Number(row.range ?? 0)),
      strength: base - woundPenalty(rules, unit.hp, constant('UNIT_MAX_HP', 100)),
    });
  }
  const strike = (owner: number, tile: number) => {
    const base = Math.max(constant('CITY_STRIKE_MIN_RS', 15), observedRanged.get(owner) ?? 0);
    const garrison = strikeGarrisons.get(tile) === owner ? constant('GARRISON_STRIKE_BONUS', 5) : 0;
    threats.push({
      tile,
      kind: 'strike',
      reach: constant('CITY_STRIKE_RANGE', 2),
      strength: base + garrison,
    });
  };
  for (const city of Object.values(state.cities))
    if (visible(city.tile) && hostile(state, civ, city.owner) && standingWalls(city))
      strike(city.owner, city.tile);
  for (const district of Object.values(state.districts.byTile)) {
    if (
      !visible(district.tile) ||
      district.type !== 'dist.encampment' ||
      !district.complete ||
      district.pillaged ||
      district.hp <= 0
    )
      continue;
    const city = state.cities[district.city];
    if (city && visible(city.tile) && hostile(state, civ, city.owner) && standingWalls(city))
      strike(city.owner, district.tile);
  }

  const covered = new Map<number, { strongest: Threat[]; melee: boolean }>();
  const axial = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  const cap = rules.constants.AI?.AI_DANGER_MAX_THREATS ?? 8;
  return function dangerTo(unit: Unit, tile: number) {
    const terrain = tileAt(state, tile);
    if (!terrain || !known(tile) || unit.owner !== civ) return 0;
    let sources = covered.get(tile);
    if (!sources) {
      const water = isWater(state, tile);
      const coast = isCoastal(state, tile, (at) => (known(at) ? tileAt(state, at) : undefined));
      const reaching = threats.filter(
        ({ kind, reach, tile: source }) =>
          (kind !== 'landMelee' || !water) &&
          (kind !== 'navalMelee' || water || coast) &&
          hexDistance(axial(source), axial(tile)) <= reach,
      );
      sources = {
        melee: reaching.some(({ kind }) => kind === 'landMelee' || kind === 'navalMelee'),
        strongest: reaching
          .sort((a, b) => b.strength - a.strength || a.tile - b.tile)
          .slice(0, cap),
      };
      covered.set(tile, sources);
    }
    const slot = unitSlot(rules, unit.type);
    if (slot !== 'military' && slot !== 'ship') return sources.melee ? 100 : 0;

    const remembered = state.civs[civ]?.seen[tile];
    const tileView = visible(tile)
      ? terrain
      : {
          relief: terrain.relief,
          feature: remembered?.feature ?? null,
        };
    const defender = slot === 'military' ? { ...unit, embarked: isWater(state, tile) } : unit;
    let defense = defenseBase(state, rules, defender);
    if (slot === 'military' && !defender.embarked)
      naturalTerrainDefense(tileView, (_label, value) => (defense += value));
    return sources.strongest.reduce((total, { kind, strength }) => {
      const penalty =
        kind === 'bombard'
          ? constant('BOMBARD_VS_UNIT_PENALTY', 17)
          : kind === 'landRanged' && slot === 'ship'
            ? constant('RANGED_VS_STRUCTURE_PENALTY', 17)
            : kind === 'strike' && rules.records[unit.type]?.class === 'uclass.siege'
              ? constant('SIEGE_VS_STRIKE_BONUS', 10)
              : 0;
      return total + damage(rules, Infinity, strength - defense - penalty, 100);
    }, 0);
  };
}

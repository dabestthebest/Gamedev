import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, EraId, ResourceId, TechId, UnitTypeId } from '#rules/state/ids.ts';

interface TechRow {
  id: TechId;
  era: EraId;
  col: number;
  row: number;
  prerequisites: TechId[];
  cost: number;
}

export const futureTech = 'tech.future_tech';

const noEureka = new Set(['tech.pottery', 'tech.mining', 'tech.animal_husbandry', futureTech]);
export const hasEureka = (tech: TechId) => !noEureka.has(tech);

export function eurekaPool(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  inEra: (era: string) => boolean,
) {
  const research = state.tech.civs[civ];
  if (!research) return [];
  return ((rules.order.tech ?? []) as readonly TechId[])
    .flatMap((id) => {
      const tech = techRow(rules, id);
      if (!tech || !hasEureka(id) || research.known.includes(id) || id in research.boosted)
        return [];
      return inEra(tech.era) ? [tech] : [];
    })
    .sort((a, b) => a.col - b.col || a.row - b.row);
}

export function civEra(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const { rules } = ctx;
  return (state.tech.civs[civ]?.known ?? []).reduce<EraId>((highest, tech) => {
    const era = techRow(rules, tech)?.era;
    return era &&
      Number(rules.records[era]?.eraIndex) > Number(rules.records[highest]?.eraIndex ?? 0)
      ? era
      : highest;
  }, 'era.ancient');
}

export function hasCompletedTree(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  const known = state.tech.civs[civ]?.known;
  const tree = (rules.order.tech ?? []).filter((id) => id !== futureTech);
  return !!known && tree.length > 0 && tree.every((id) => known.includes(id as TechId));
}

export function futureTechCost(rules: Ruleset, repeats: number) {
  const { TECH } = rules.constants;
  return Math.floor(
    ((TECH?.FUTURE_TECH_BASE_COST ?? 1110) *
      10 *
      (100 + (TECH?.FUTURE_TECH_STEP_PERCENT ?? 10) * repeats)) /
      100,
  );
}

export function techRow(rules: Ruleset, tech: TechId): Readonly<TechRow> | undefined {
  return tech !== futureTech && tech.startsWith('tech.')
    ? (rules.records[tech] as unknown as Readonly<TechRow> | undefined)
    : undefined;
}

export function resourceVisible(
  state: Readonly<GameState>,
  rules: Ruleset,
  resource: ResourceId,
  civ: CivId,
) {
  const row = rules.records[resource];
  if (!row) return false;
  const tech = row.revealTech;
  return typeof tech !== 'string' || knowsTech(state, civ, tech as TechId);
}

export function knowsTech(state: Readonly<GameState>, civ: CivId, tech: TechId) {
  return state.civs[civ]?.kind === 'cityState'
    ? isHalfKnown(state, tech)
    : (state.tech.civs[civ]?.known.includes(tech) ?? false);
}

export function isHalfKnown(state: Readonly<GameState>, tech: TechId) {
  const majors = state.civs.filter(({ kind, alive }) => kind === 'major' && alive);
  return (
    2 * majors.filter(({ id }) => state.tech.civs[id]?.known.includes(tech)).length >= majors.length
  );
}

export function bestUnitKnownByHalf(
  state: Readonly<GameState>,
  rules: Ruleset,
  role: 'melee' | 'ranged' | 'naval',
): UnitTypeId | null {
  let best: { id: UnitTypeId; strength: number; melee: boolean } | null = null;
  for (const id of (rules.order.unit ?? []) as readonly UnitTypeId[]) {
    const row = rules.records[id];
    if (!row || row.replaces != null) continue;
    const melee = row.class === 'uclass.melee';
    const matches =
      role === 'melee'
        ? melee || row.class === 'uclass.anti_cavalry'
        : row.class === (role === 'ranged' ? 'uclass.ranged' : 'uclass.naval_melee');
    const strength = role === 'ranged' ? row.rs : row.cs;
    if (
      !matches ||
      typeof strength !== 'number' ||
      (row.tech !== null &&
        (typeof row.tech !== 'string' || !isHalfKnown(state, row.tech as TechId)))
    )
      continue;
    if (!best || strength > best.strength || (strength === best.strength && melee && !best.melee))
      best = { id, strength, melee };
  }
  return best?.id ?? null;
}

export function availableResearch(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
): TechId[] {
  if (hasCompletedTree(state, rules, civ)) return [futureTech];
  const known = new Set(state.tech.civs[civ]?.known);
  return (rules.order.tech ?? [])
    .filter((id) => id !== futureTech)
    .map((id) => techRow(rules, id as TechId)!)
    .filter(({ id, prerequisites }) => !known.has(id) && prerequisites.every((p) => known.has(p)))
    .map(({ id }) => id);
}

export function researchPath(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  target: TechId,
): TechId[] {
  if (target === futureTech) return hasCompletedTree(state, rules, civ) ? [futureTech] : [];
  const known = new Set(state.tech.civs[civ]?.known);
  const path = new Set<Readonly<TechRow>>();
  function visit(id: TechId) {
    const row = techRow(rules, id);
    if (!row || known.has(id) || path.has(row)) return;
    path.add(row);
    row.prerequisites.forEach(visit);
  }
  visit(target);
  return [...path].sort((a, b) => a.col - b.col || a.row - b.row).map(({ id }) => id);
}

export function researchCost(state: Readonly<GameState>, rules: Ruleset, civ: CivId, tech: TechId) {
  if (tech === futureTech)
    return hasCompletedTree(state, rules, civ)
      ? futureTechCost(rules, state.tech.civs[civ]!.futureTechs)
      : undefined;
  const row = techRow(rules, tech);
  if (!row) return undefined;
  const majors = state.civs.filter(({ kind, alive }) => kind === 'major' && alive);
  const n = Math.max(1, majors.length);
  const k = majors.filter(
    ({ id }) =>
      id !== civ &&
      state.diplomacy.pairs[`${Math.min(civ, id)}:${Math.max(civ, id)}`]?.met != null &&
      state.tech.civs[id]?.known.includes(tech),
  ).length;
  const eureka = state.tech.civs[civ]?.boosted[tech] ?? 0;
  const catchup = rules.constants.TECH?.CATCHUP_PERCENT ?? 30;
  return Math.floor((row.cost * (100 - eureka) * n) / (100 * n + catchup * k));
}

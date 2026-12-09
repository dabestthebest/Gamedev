import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { PolicyId, PolicyTreeId } from '#rules/state/ids.ts';
import type { InvariantError } from '#rules/state/invariants.ts';
import { greatWorkCapacity } from './greatWorks.ts';
import { civEraIndex, policyRow, treeRow } from './policies.ts';

export function cultureInvariants(state: Readonly<GameState>, { rules }: RulesContext<Ruleset>) {
  const errors: InvariantError[] = [];
  const add = (code: string, message: string) => errors.push({ system: 'culture', code, message });
  for (const [key, pool] of Object.entries(state.culture.civs)) {
    const civ = Number(key);
    if (Math.min(pool.culture, pool.lifetime, pool.freePolicies) < 0)
      add('CULTURE_BALANCE', `Civ ${civ} has a negative culture balance or free-policy count`);
    const era = civEraIndex(state, rules, civ);
    const seen = new Set<PolicyId>();
    const completed: PolicyTreeId[] = [];
    for (const id of pool.policies) {
      const policy = policyRow(rules, id);
      const tree = policy && treeRow(rules, policy.tree);
      if (
        !policy ||
        !tree ||
        seen.has(id) ||
        tree.era > era ||
        policy.requires.some((required) => !seen.has(required))
      ) {
        add('CULTURE_POLICY', `Civ ${civ} has an invalid policy adoption: ${id}`);
        continue;
      }
      seen.add(id);
      if (tree.policies.every((member) => seen.has(member))) completed.push(tree.id);
    }
    if (
      completed.length !== pool.treesCompleted.length ||
      completed.some((id, i) => id !== pool.treesCompleted[i])
    )
      add('CULTURE_TREES', `Civ ${civ} has invalid completed policy trees`);
  }
  const occupied = new Map<string, number>();
  for (const work of Object.values(state.culture.greatWorks)) {
    const district = state.districts.byTile[work.tile];
    const key = `${work.city}:${work.building}`;
    const count = (occupied.get(key) ?? 0) + 1;
    occupied.set(key, count);
    if (
      !state.cities[work.city] ||
      district?.city !== work.city ||
      !district.complete ||
      !district.buildings.some(({ id }) => id === work.building) ||
      count > greatWorkCapacity(rules, work.building)
    )
      add('CULTURE_GREAT_WORK', `Great Work ${work.id} lacks a building slot in city ${work.city}`);
  }
  for (const [civ, stats] of Object.entries(state.stats))
    if (
      (stats['abilities.legalism_monuments'] ?? 0) > (rules.constants.POL?.LEGALISM_MONUMENTS ?? 3)
    )
      add('CULTURE_LEGALISM', `Civ ${civ} exceeded the Legalism Monument limit`);
  return errors;
}

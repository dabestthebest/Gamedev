import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { policyRow, treeRow } from '#rules/culture/policies.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import type { PolicyId } from '#rules/state/ids.ts';
import { makeState } from './makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const rules = loadRuleset();

export function victoryProgressFixture(warned = false, continued: boolean | 'culture' = false) {
  const { state, ctx, tiles, units } = makeState(['gAg.g.gSgBg.g.g.g.gCg.g.g.g.'], {
    rules,
    seed: 'wp-158-victory-progress',
    turn: 172,
    civs: [
      { civType: 'civ.korea', human: true },
      { civType: 'civ.greece' },
      { civType: 'civ.rome' },
      { civType: 'civ.england' },
    ],
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      C: { owner: 2, type: 'unit.settler' },
      S: { owner: 0, type: 'unit.scout' },
    },
  });
  state.map.starts = [tiles.A!, tiles.B!, tiles.C!];
  for (const [civ, label] of ['A', 'B', 'C'].entries()) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ === 0 ? 'player' : 'ai';
    const result = applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx);
    if (!result.ok) throw new Error(result.reason);
  }
  Object.assign(state.meta, { activeCiv: 0, phase: 'player' });
  for (const civ of [1, 3]) addPair(state, pairKey(0, civ)).met = 79;
  Object.assign(state.civs[3]!, { alive: false, eliminatedTurn: 80 });
  const policies = rules.order.pol!.slice(0, continued === 'culture' ? 20 : 18) as PolicyId[];
  const treesCompleted = [...new Set(policies.map((id) => policyRow(rules, id)!.tree))].filter(
    (id) => treeRow(rules, id)!.policies.every((policy) => policies.includes(policy)),
  );
  state.culture.civs[1] = {
    policies,
    culture: 0,
    lifetime: 0,
    freePolicies: 0,
    treesCompleted,
  };
  state.tech.civs[1] = {
    known: ['tech.industrialization'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const athens = state.cities[state.map.tiles[tiles.B!]!.city!]!;
  athens.customName = 'Athens';
  athens.population = 53;
  athens.worked = [];
  athens.queue = [{ kind: 'project', id: 'proj.utopia' }];
  athens.progress['project:proj.utopia'] = 1200;
  state.victory.warnings = ['1:culture:utopia'];
  if (warned) {
    const city = state.map.tiles[tiles.C!]!.city!;
    state.victory.spaceComponents[2] = {
      'proj.launch_booster': city,
      'proj.launch_guidance': city,
    };
    state.victory.warnings.push('2:science:components');
  }
  if (continued === 'culture') {
    athens.queue = [];
    delete athens.progress['project:proj.utopia'];
    (state.stats[1] ??= {})['victory.utopia'] = 1;
    Object.assign(state.victory, { winner: 1, type: 'culture', turn: 172, warnings: [] });
    state.meta.phase = 'ended';
  } else if (continued) {
    Object.assign(state.victory, { winner: 0, type: 'science', turn: 172, continued });
  }
  return { state, ctx, tiles };
}

export function victoryProgressSave(warned: boolean, continued: boolean | 'culture') {
  const { state } = victoryProgressFixture(warned, continued);
  return createSave(
    state,
    { name: 'Victory progress fixture', gameId: 'wp-158', playSeconds: 0, buildId: 'test' },
    'quick',
  );
}

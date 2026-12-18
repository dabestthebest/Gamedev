import { AI_POWER_X100 } from '#core/_generated/tables.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Memory = GameState['ai'][number];

export interface AIDebugInfo {
  civ: number;
  turn: number;
  strategy: Record<string, unknown>;
  operation: Record<string, unknown> | null;
  settle: {
    sites: { tile: number; value: number; terms: Record<string, number> }[];
    targets: number[];
  };
  danger: (number | null)[];
  influence: (number | null)[];
  plans: Memory['cityPlans'];
  planScores: Record<number, { tile: number; kind: string; score: number }[]>;
  production: Record<
    number,
    { item: unknown; value: number; turns: number | null; utility: number }[]
  >;
  research: string[];
  tactics: { kills: unknown[]; attacks: unknown[]; positions: unknown[]; camp: unknown };
  log: { command: Command; reason: string }[];
}

export function debugTurn(civ: number, turn: number): AIDebugInfo {
  return {
    civ,
    turn,
    strategy: {},
    operation: null,
    settle: { sites: [], targets: [] },
    danger: [],
    influence: [],
    plans: {},
    planScores: {},
    production: {},
    research: [],
    tactics: { kills: [], attacks: [], positions: [], camp: null },
    log: [],
  };
}

export function debugMaps(
  info: AIDebugInfo,
  view: View,
  tiles: GameState['map']['tiles'],
  planning: boolean,
) {
  const reference = view.automation.landMilitary()[0] ?? view.automation.ownUnits()[0];
  const strategy = planning ? view.strategy() : null;
  info.danger = tiles.map((_, tile) =>
    view.explored(tile) && reference ? view.dangerTo(reference, tile) : null,
  );
  info.influence = tiles.map((_, tile) =>
    view.explored(tile) && strategy
      ? strategy.influence(tile, 'friendly') - strategy.influence(tile, 'hostile')
      : null,
  );
}

export function finishDebug(info: AIDebugInfo, memory: Memory, view: View, rules: Ruleset) {
  Object.assign(info.strategy, {
    focus: memory.focus,
    posture: memory.posture,
    postureSince: memory.postureSince,
    plannedWar: memory.plannedWar,
    motivation: memory.motivation,
    denialTarget: memory.numbers.denialTarget ?? null,
  });
  const operation = memory.operation;
  if (operation) {
    info.operation = {
      ...info.operation,
      ...operation,
      currentPower: view.automation
        .ownUnits()
        .filter(({ id }) => operation.units.includes(id))
        .reduce(
          (sum, unit) =>
            sum +
            Math.floor(
              ((AI_POWER_X100[Number(rules.records[unit.type]?.cs)] ?? 0) * unit.hp) / 100,
            ),
          0,
        ),
      slotExtras: {
        siege: memory.numbers['slot.siege'] ?? 0,
        line: memory.numbers['slot.line'] ?? 0,
      },
    };
  } else info.operation = null;
  info.settle.targets = memory.settleTargets;
  const sites = new Map<number, AIDebugInfo['settle']['sites'][number]>();
  for (const site of info.settle.sites.toSorted((a, b) => b.value - a.value || a.tile - b.tile))
    if (!sites.has(site.tile)) sites.set(site.tile, site);
  info.settle.sites = Array.from(sites.values()).slice(0, 10);
  info.plans = memory.cityPlans;
}

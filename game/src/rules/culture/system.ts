import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EffectProvider } from '#rules/effects/types.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { policyEffects } from './effects.ts';
import { cultureOf, grantCulture } from './grants.ts';
import { createGreatWork, greatWorkEffects, greatWorksIn } from './greatWorks.ts';
import { cultureInvariants } from './invariants.ts';
import {
  adoptPolicy,
  announcePolicy,
  canAdopt,
  civEraIndex,
  empireCulture,
  policyCityLost,
} from './policies.ts';

function stepCulture(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  scratch: { culture?: Partial<Record<CivId, number>>; faith?: Partial<Record<CivId, number>> },
) {
  for (const { id: civ, alive, kind } of state.civs) {
    if (!alive || kind !== 'major') continue;
    const before = canAdopt(state, ctx, civ);
    grantCulture(
      state,
      civ,
      empireCulture(state, ctx, civ, scratch.culture?.[civ] ?? 0, scratch.faith?.[civ] ?? 0, true)
        .total,
    );
    announcePolicy(state, ctx, civ, before);
  }
}

const system = {
  id: 'culture',
  order: 130,
  commands: { AdoptPolicy: adoptPolicy },
  reactions: {
    EffectGranted(state, { target, effect, source }, ctx) {
      if (target.kind === 'city' && effect.kind === 'greatWork') {
        createGreatWork(state, ctx, target.city, source);
        return;
      }
      const civ =
        target.kind === 'civ'
          ? target.civ
          : target.kind === 'city' && source.kind === 'greatPerson' && effect.kind === 'culture'
            ? state.cities[target.city]?.owner
            : undefined;
      if (civ === undefined) return;
      const amount =
        effect.kind === 'culture'
          ? effect.params.amount
          : effect.kind === 'grant'
            ? effect.params.freePolicy
            : undefined;
      if (
        state.civs[civ]?.kind !== 'major' ||
        !state.civs[civ]?.alive ||
        typeof amount !== 'number' ||
        !Number.isSafeInteger(amount) ||
        amount <= 0
      )
        return;
      const before = canAdopt(state, ctx, civ);
      if (effect.kind === 'culture') grantCulture(state, civ, amount);
      else cultureOf(state, civ).freePolicies += amount;
      announcePolicy(state, ctx, civ, before);
    },
    CivEraEntered(state, { civ, era }, ctx) {
      const index = ctx.rules.records[era]?.eraIndex;
      if (
        typeof index === 'number' &&
        index > 0 &&
        index === civEraIndex(state, ctx.rules, civ) &&
        (ctx.rules.order.ptree ?? []).some((tree) => ctx.rules.records[tree]?.era === index)
      )
        announcePolicy(state, ctx, civ, canAdopt(state, ctx, civ, index - 1));
    },
    CityTransferred(state, { city, from, to }, ctx) {
      for (const work of greatWorksIn(state, city)) work.owner = to;
      policyCityLost(state, ctx, from);
    },
    CityRemoved(state, { city, owner }, ctx) {
      for (const work of greatWorksIn(state, city)) delete state.culture.greatWorks[work.id];
      policyCityLost(state, ctx, owner);
    },
  },
  settle: null,
  invariants: [cultureInvariants],
  roundSteps: { culture: stepCulture },
  effectProviders: [policyEffects, greatWorkEffects],
  itemGates: [],
  blockers: null,
  init(state: GameState) {
    for (const { id, kind } of state.civs) if (kind === 'major') cultureOf(state, id);
  },
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: EffectProvider[];
  itemGates: [];
  blockers: null;
  init: (state: GameState) => void;
};

export default system;

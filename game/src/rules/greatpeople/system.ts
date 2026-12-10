import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { addFaith } from '#rules/engine/treasury.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import { prophetCost } from '#rules/religion/prophets.ts';
import type { CivId, EraId, GreatPersonClassId } from '#rules/state/ids.ts';
import { activateGreatPerson } from './activation.ts';
import { greatPersonAura } from './aura.ts';
import { greatPersonLegacy } from './legacy.ts';
import { classes, hasClaimedProphet, offer, prophet, recomputeOffers } from './offers.ts';
import {
  available,
  eligible,
  grantPerson,
  major,
  notifyAvailable,
  passGreatPerson,
  patronizeGreatPerson,
  priorityWinner,
  recruit,
  recruitGreatPerson,
  settleAutoRecruit,
} from './recruitment.ts';

function addPoints(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  cls: GreatPersonClassId,
  amount: number,
  sweep = false,
) {
  const { greatPeople: gp } = state;
  const pool = (gp.points[civ] ??= {});
  const closed =
    (gp.offers[cls] ?? offer(state, ctx.rules, cls)).length === 0 ||
    (cls === prophet && hasClaimedProphet(state, ctx.rules, civ));
  if (!closed) {
    pool[cls] = (pool[cls] ?? 0) + amount;
    return;
  }
  const converted = amount + (sweep ? (pool[cls] ?? 0) : 0);
  if (sweep) pool[cls] = 0;
  if (converted <= 0) return;
  const faith = Math.floor((converted * ctx.rules.constants.GP!.GP_FAITH_PER_POINT_PCT!) / 100);
  addFaith(state, ctx, civ, faith, 'greatPeopleConversion');
  ctx.emit(
    {
      type: 'EffectGranted',
      target: { kind: 'civ', civ },
      source: { kind: 'system', id: 'greatPeopleConversion', civ, city: null },
      effect: { kind: 'faith', scope: 'civ', params: { amount: faith }, when: [] },
    },
    { civs: [civ], tiles: [], global: false },
  );
}

function settlePeople(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  { gpp }: { gpp?: Partial<Record<CivId, Partial<Record<GreatPersonClassId, number>>>> },
) {
  settleAutoRecruit(state, ctx);
  for (const { id } of state.civs) {
    if (!major(state, id)) continue;
    for (const cls of classes(ctx.rules))
      addPoints(state, ctx, id, cls, gpp?.[id]?.[cls] ?? 0, true);
  }
  for (;;) {
    const cost = prophetCost(state, ctx.rules) * 10;
    const rivals = state.civs
      .filter(({ id }) => eligible(state, ctx.rules, id))
      .map(({ id }) => ({ id, points: state.greatPeople.points[id]?.[prophet] ?? 0 }))
      .filter(({ points }) => points >= cost);
    const winner = priorityWinner(state, rivals);
    if (!winner) break;
    recruit(state, ctx, winner.id, offer(state, ctx.rules, prophet)[0]!, 'points', true);
  }
  notifyAvailable(state, ctx);
}

export default {
  id: 'greatpeople',
  order: 150,
  commands: {
    RecruitGreatPerson: recruitGreatPerson,
    PassGreatPerson: passGreatPerson,
    PatronizeGreatPerson: patronizeGreatPerson,
    ActivateGreatPerson: activateGreatPerson,
  },
  deferredCommands: [],
  reactions: {
    CivTurnEnded(state, { civ }, ctx) {
      if (major(state, civ)) state.greatPeople.autoEligible[civ] = available(state, ctx.rules, civ);
    },
    EffectGranted(state, { target, effect }, ctx) {
      if (target.kind !== 'civ' || !major(state, target.civ)) return;
      const { amount, class: cls } = effect.params;
      if (
        effect.kind === 'gpPoints' &&
        typeof amount === 'number' &&
        typeof cls === 'string' &&
        classes(ctx.rules).includes(cls as GreatPersonClassId)
      )
        addPoints(state, ctx, target.civ, cls as GreatPersonClassId, amount);
      if (
        effect.kind === 'grant' &&
        effect.params.kind === 'prophetPoints' &&
        typeof effect.params.fallbackFaith === 'number'
      ) {
        const civ = target.civ;
        if (!eligible(state, ctx.rules, civ)) {
          addFaith(state, ctx, civ, effect.params.fallbackFaith, 'stonehenge');
          return;
        }
        addPoints(
          state,
          ctx,
          civ,
          prophet,
          Math.max(
            0,
            prophetCost(state, ctx.rules) * 10 - (state.greatPeople.points[civ]?.[prophet] ?? 0),
          ),
        );
        recruit(state, ctx, civ, offer(state, ctx.rules, prophet)[0]!, 'points');
      }
      const grant = effect.params.greatPerson;
      if (
        effect.kind === 'grant' &&
        grant &&
        typeof grant === 'object' &&
        'class' in grant &&
        typeof grant.class === 'string'
      )
        grantPerson(state, ctx, target.civ, grant.class);
    },
    WorldEraStarted(state, { era }, ctx) {
      const index = Number(ctx.rules.records[era]?.eraIndex);
      const previousEra = ctx.rules.order.era?.find(
        (id) => ctx.rules.records[id]?.eraIndex === index - 1,
      );
      const before = previousEra
        ? { ...state, eras: { ...state.eras, world: previousEra as EraId } }
        : state;
      const previous = new Map(state.civs.map(({ id }) => [id, available(before, ctx.rules, id)]));
      recomputeOffers(state, ctx);
      notifyAvailable(state, ctx, previous);
    },
    GreatPersonRecruited: (state, _event, ctx) => {
      recomputeOffers(state, ctx);
    },
    UnitRemoved(state, { unit }) {
      delete state.greatPeople.units[unit];
    },
    CivEliminated(state, { civ }) {
      delete state.greatPeople.points[civ];
      delete state.greatPeople.passed[civ];
      delete state.greatPeople.autoEligible[civ];
    },
  },
  init(state: GameState, ctx: RulesContext<Ruleset>) {
    recomputeOffers(state, ctx, false);
    for (const { id } of state.civs)
      if (major(state, id))
        state.greatPeople.points[id] = Object.fromEntries(
          classes(ctx.rules).map((cls) => [cls, 0]),
        );
  },
  roundSteps: { greatPeople: settlePeople },
  settle: null,
  invariants: [],
  effectProviders: [greatPersonAura, greatPersonLegacy],
  itemGates: [],
  blockers: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  deferredCommands: string[];
  init: unknown;
  effectProviders: [typeof greatPersonAura, typeof greatPersonLegacy];
  itemGates: [];
  blockers: null;
};

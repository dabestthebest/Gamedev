import { pick } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { addFaith } from '#rules/engine/treasury.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import { canClaimProphet, prophetCost } from '#rules/religion/prophets.ts';
import type { CivId, EraId, GreatPersonClassId, GreatPersonId } from '#rules/state/ids.ts';
import {
  classes,
  greatPersonCost,
  hasClaimedProphet,
  offer,
  prophet,
  recomputeOffers,
} from './offers.ts';

const major = (state: Readonly<GameState>, civ: CivId) =>
  state.civs[civ]?.alive && state.civs[civ]?.kind === 'major';

function available(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  return classes(rules)
    .filter((cls) => cls !== prophet)
    .flatMap((cls) =>
      (state.greatPeople.offers[cls] ?? []).filter(
        (person) =>
          (state.greatPeople.points[civ]?.[cls] ?? 0) >=
            (greatPersonCost(state, rules, person) ?? Infinity) * 10 &&
          !state.greatPeople.passed[civ]?.includes(person),
      ),
    );
}

function notifyAvailable(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  previous?: Map<CivId, GreatPersonId[]>,
) {
  for (const { id } of state.civs) {
    if (!major(state, id)) continue;
    for (const person of available(state, ctx.rules, id)) {
      if (previous?.get(id)?.includes(person)) continue;
      ctx.emit(
        { type: 'GreatPersonAvailable', civ: id, person },
        { civs: [id], tiles: [], global: false },
      );
    }
  }
}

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

const eligible = (state: Readonly<GameState>, rules: Ruleset, civ: CivId) =>
  canClaimProphet(state, rules, civ) &&
  !hasClaimedProphet(state, rules, civ) &&
  offer(state, rules, prophet).length > 0;

function claimProphet(state: GameState, ctx: RulesContext<Ruleset>, civ: CivId) {
  const { greatPeople: gp } = state;
  const person = offer(state, ctx.rules, prophet)[0]!;
  gp.points[civ]![prophet]! -= prophetCost(state, ctx.rules) * 10;
  gp.claimed[person] = { civ, turn: state.meta.turn, city: null };
  gp.recruited[civ] = (gp.recruited[civ] ?? 0) + 1;
  gp.prophetsClaimed++;
  ctx.emit(
    { type: 'GreatPersonRecruited', civ, person, method: 'points', unit: null },
    { civs: [civ], tiles: [], global: true },
  );
  recomputeOffers(state, ctx);
}

function settlePeople(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  { gpp }: { gpp?: Partial<Record<CivId, Partial<Record<GreatPersonClassId, number>>>> },
) {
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
      .filter(({ points }) => points >= cost)
      .sort((a, b) => b.points - a.points || a.id - b.id);
    if (!rivals.length) break;
    const tied = rivals.filter(({ points }) => points === rivals[0]!.points);
    claimProphet(
      state,
      ctx,
      (tied.length > 1 ? pick(state.meta.rng.greatPeople, tied) : tied[0]!).id,
    );
  }
  notifyAvailable(state, ctx);
}

export default {
  id: 'greatpeople',
  order: 150,
  commands: {},
  deferredCommands: [
    'ActivateGreatPerson',
    'RecruitGreatPerson',
    'PassGreatPerson',
    'PatronizeGreatPerson',
  ],
  reactions: {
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
        claimProphet(state, ctx, civ);
      }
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
    GreatPersonRecruited: (state, _event, ctx) => recomputeOffers(state, ctx),
    CivEliminated(state, { civ }) {
      delete state.greatPeople.points[civ];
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
  effectProviders: [],
  itemGates: [],
  blockers: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  deferredCommands: string[];
  init: unknown;
  effectProviders: [];
  itemGates: [];
  blockers: null;
};

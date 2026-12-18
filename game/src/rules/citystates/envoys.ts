import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { collectEffects } from '#rules/effects/collect.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { eraIndex } from '#rules/eras/ages.ts';
import { atWar } from '#rules/movement/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import { civEra } from '#rules/tech/selectors.ts';
import { breakdown, breakdownPart } from '#rules/tiles/selectors.ts';
import type { CitystatesCommand } from './commands.ts';
import type { CitystatesEventPayloads } from './events.ts';
import { updateSuzerain } from './suzerain.ts';

const scope = (civ: CivId) => ({ civs: [civ], tiles: [], global: false });
const pool = (state: GameState, civ: CivId) =>
  (state.cityStates.influence[civ] ??= { points: 0, unspent: 0 });
const hasCityStates = (state: Readonly<GameState>) =>
  Object.keys(state.cityStates.states).length > 0;

export function metCityState(state: Readonly<GameState>, civ: CivId, cityState: CivId) {
  const key = `${Math.min(civ, cityState)}:${Math.max(civ, cityState)}` as const;
  return state.civs[cityState]?.alive && state.diplomacy.pairs[key]?.met != null
    ? state.cityStates.states[cityState]
    : undefined;
}

function availableCityState(state: Readonly<GameState>, civ: CivId, cityState: CivId) {
  return atWar(state, civ, cityState) ? undefined : metCityState(state, civ, cityState);
}

export function envoyThresholds(rules: Ruleset) {
  const cs = rules.constants.CS!;
  return [cs.CS_TIER_ONE_ENVOYS!, cs.CS_TIER_TWO_ENVOYS!, cs.CS_TIER_THREE_ENVOYS!] as const;
}

export function envoyBenefit(rules: Ruleset, type: string) {
  const kind = rules.cityStates?.[type]?.type;
  const row = typeof kind === 'string' ? rules.cityStateKinds?.[kind] : undefined;
  if (
    typeof row?.tierAmount !== 'string' ||
    typeof row.tierYield !== 'string' ||
    typeof row.district !== 'string'
  )
    return undefined;
  return {
    district: row.district,
    yield: row.tierYield,
    amount: rules.constants.CS![row.tierAmount]!,
    unitsOnly: row.unitsOnly === true,
  };
}

export function countCityStates(
  state: Readonly<GameState>,
  civ: CivId,
  minEnvoys: number,
  suzerainOnly: boolean,
) {
  return state.civs.filter(({ id }) => {
    const record = availableCityState(state, civ, id);
    return (
      record && (record.envoys[civ] ?? 0) >= minEnvoys && (!suzerainOnly || record.suzerain === civ)
    );
  }).length;
}

export function envoyTiers(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  cityState: CivId,
) {
  const placed = availableCityState(state, civ, cityState)?.envoys[civ] ?? 0;
  return envoyThresholds(rules).filter((n) => placed >= n).length;
}

export function influenceRate(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  if (!hasCityStates(state) || !state.civs[civ]?.alive || state.civs[civ]?.kind !== 'major')
    return breakdown('T10', []);
  const era = eraIndex(ctx.rules, civEra(state, ctx, civ));
  const cs = ctx.rules.constants.CS!;
  const base =
    era < 2 ? cs.CS_INFLUENCE_EARLY! : era < 4 ? cs.CS_INFLUENCE_MIDDLE! : cs.CS_INFLUENCE_LATE!;
  const parts = [breakdownPart('BD_INFLUENCE_BASE', base)];
  const effects = collectEffects(
    state,
    ctx,
    { kind: 'civ', civ },
    {
      content: () => [],
      providers: ctx.providedEffects ? [ctx.providedEffects] : [],
      testCondition: ({ kind, params }) =>
        kind === 'owner.controller' &&
        conditionEvaluators['owner.controller'](params.is, state.civs[civ]),
    },
  );
  let pct = 0;
  let difficulty: { pct: number; source: (typeof effects)[number]['source'] } | undefined;
  for (const { effect, source } of effects) {
    if (effect.kind === 'influence.flat' && typeof effect.params.amount === 'number')
      parts.push(
        breakdownPart(
          source.id,
          effectAppliers['influence.flat'](effect.params.amount),
          'add',
          source,
        ),
      );
    if (effect.kind === 'influence.pct' && typeof effect.params.pct === 'number') {
      if (source.kind === 'difficulty') difficulty = { pct: effect.params.pct, source };
      else pct += effect.params.pct;
    }
  }
  const subtotal = breakdown('T10', parts).total;
  if (pct)
    parts.push(
      breakdownPart('BD_INFLUENCE_PCT', effectAppliers['influence.pct'](subtotal, pct), 'add'),
    );
  if (difficulty)
    parts.push({
      ...breakdownPart(
        'BD_DIFFICULTY',
        effectAppliers['influence.pct'](subtotal, pct + difficulty.pct) -
          effectAppliers['influence.pct'](subtotal, pct),
        'add',
        difficulty.source,
      ),
      params: { difficulty: difficulty.source.id },
    });
  return breakdown('T10', parts);
}

export function turnsToNextEnvoy(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
) {
  const rate = influenceRate(state, ctx, civ).total;
  if (rate <= 0) return null;
  return Math.max(
    0,
    Math.ceil(
      (ctx.rules.constants.CS!.CS_ENVOY_COST! - (state.cityStates.influence[civ]?.points ?? 0)) /
        rate,
    ),
  );
}

export function earnEnvoys(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  count: number,
  source: 'influence' | 'era' | 'greatPerson',
) {
  if (
    !hasCityStates(state) ||
    !state.civs[civ]?.alive ||
    state.civs[civ]?.kind !== 'major' ||
    count <= 0
  )
    return;
  pool(state, civ).unspent += count;
  ctx.emit({ type: 'EnvoysEarned', civ, count, source }, scope(civ));
}

export function placeEnvoys(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  cityState: CivId,
  count: number,
  source?: Extract<
    CitystatesEventPayloads['EnvoysEarned']['source'],
    'firstMeet' | 'quest' | 'liberation'
  >,
) {
  const record = state.cityStates.states[cityState]!;
  const before = record.envoys[civ] ?? 0;
  record.envoys[civ] = before + count;
  ctx.observeEnvoyPlacement?.(state, civ, cityState, before, record.envoys[civ]);
  if (source) ctx.emit({ type: 'EnvoysEarned', civ, count, source }, scope(civ));
  ctx.emit({ type: 'EnvoysSent', civ, cityState, count }, scope(civ));
  updateSuzerain(state, ctx, cityState);
}

export function accrueInfluence(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const { id, kind, alive } of state.civs) {
    if (kind !== 'major' || !alive || !hasCityStates(state)) continue;
    const record = pool(state, id);
    const cost = ctx.rules.constants.CS!.CS_ENVOY_COST!;
    record.points += influenceRate(state, ctx, id).total;
    const count = Math.floor(record.points / cost);
    record.points -= count * cost;
    earnEnvoys(state, ctx, id, count, 'influence');
  }
}

export function removeEliminatedEnvoys(state: GameState, civ: CivId) {
  if (state.civs[civ]?.kind !== 'major') return;
  delete state.cityStates.influence[civ];
  for (const record of Object.values(state.cityStates.states)) {
    delete record.envoys[civ];
    delete record.quests[civ];
    delete record.questEmptied[civ];
    delete record.envoysAtConquest[civ];
  }
}

export const sendEnvoy: CommandHandler<
  Extract<CitystatesCommand, { type: 'SendEnvoy' }>,
  Ruleset
> = {
  validate(state, { civ, cityState, count }) {
    const key = `${Math.min(civ, cityState)}:${Math.max(civ, cityState)}` as const;
    const reason =
      state.civs[civ]?.kind !== 'major'
        ? 'ERR_CS_NOT_MAJOR'
        : state.civs[cityState]?.kind !== 'cityState' ||
            !state.civs[cityState]?.alive ||
            !state.cityStates.states[cityState]
          ? 'ERR_CS_NOT_CITY_STATE'
          : state.diplomacy.pairs[key]?.met == null
            ? 'ERR_CS_NOT_MET'
            : atWar(state, civ, cityState)
              ? 'ERR_CS_AT_WAR'
              : !Number.isInteger(count) ||
                  count < 1 ||
                  count > (state.cityStates.influence[civ]?.unspent ?? 0)
                ? 'ERR_CS_NOT_ENOUGH_ENVOYS'
                : null;
    return reason ? { ok: false, reason, params: {} } : { ok: true };
  },
  apply(state, { civ, cityState, count }, ctx) {
    pool(state, civ).unspent -= count;
    placeEnvoys(state, ctx, civ, cityState, count);
  },
  legal(state, civ) {
    const count = state.cityStates.influence[civ]?.unspent ?? 0;
    return Object.keys(state.cityStates.states)
      .map(Number)
      .sort((a, b) => a - b)
      .flatMap((cityState) =>
        Array.from({ length: count }, (_, index) => ({
          type: 'SendEnvoy',
          civ,
          cityState,
          count: index + 1,
        })),
      );
  },
};

import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { incomeScale } from './dealItems.ts';
import {
  allowsMultilateralTreaties,
  atWar,
  attitude,
  denounced,
  isMet,
  viewOf,
} from './selectors.ts';
import type { ProposalTerms } from './slice.ts';
import { aiWarGate, declare, warGate } from './war.ts';

type Terms = Extract<ProposalTerms, { kind: 'jointWar' }>;
const gold = ({ give }: Terms) => (give[0]?.kind === 'gold' ? give[0].amount : 0);

export function jointWarRefusal(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  to: CivId,
  terms: Terms,
) {
  const { target } = terms;
  const ids = [from, to, target];
  if (
    new Set(ids).size !== 3 ||
    !ids.every((id) => state.civs[id]?.alive && state.civs[id]?.kind === 'major')
  )
    return 'ERR_DIP_NOT_MAJOR';
  if (!isMet(state, from, to)) return 'ERR_DIP_NOT_MET';
  if (!allowsMultilateralTreaties(state)) return 'ERR_DIP_FEW_MAJORS';
  if (atWar(state, from, to)) return 'ERR_DIP_AT_WAR';
  if (![from, to].every((id) => state.tech.civs[id]?.known.includes('tech.currency')))
    return 'ERR_DIP_TECH';
  const gate = warGate(state, from, target) ?? warGate(state, to, target);
  if (gate) return gate;
  const { rules } = ctx;
  if (
    ![from, to].some(
      (id) =>
        denounced(state, rules, id, target) &&
        state.meta.turn - viewOf(state, id, target)!.denounced! >=
          rules.constants.DIP!.FORMAL_WAR_DENOUNCE_TURNS!,
    )
  )
    return 'ERR_DIP_NO_CASUS';
  if (
    terms.give.length > 1 ||
    (terms.give.length === 1 &&
      (terms.give[0]?.kind !== 'gold' ||
        !Number.isSafeInteger(gold(terms)) ||
        gold(terms) <= 0 ||
        gold(terms) > state.civs[from]!.gold))
  )
    return 'ERR_DIP_ITEM_UNAVAILABLE';
  return aiWarGate(state, ctx, from, target);
}

export function evaluateJointWar(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  to: CivId,
  terms: Terms,
) {
  const { target } = terms;
  const { rules } = ctx;
  const dip = rules.constants.DIP!;
  if (
    (attitude(state, rules, to, from, ctx.options)?.total ?? 0) < dip.FRIENDLY_MIN! ||
    (attitude(state, rules, to, target, ctx.options)?.total ?? 0) >= dip.FRIENDLY_MIN!
  )
    return { reason: 'DIP_REJECT_ATTITUDE', gap: null };
  const motivation = state.ai[to]?.motivation[target] ?? 0;
  if (motivation < dip.JOINT_WAR_MOTIVATION_MIN!) return { reason: 'ERR_DIP_AI_GATE', gap: null };
  const gap =
    10 * Math.max(0, -motivation) * dip.JOINT_WAR_POINT_MULT! * incomeScale(state, ctx, to) -
    gold(terms);
  if (gap > 0) return { reason: 'DIP_REJECT_VALUE', gap };
  const units = Object.values(state.units).filter((unit) => {
    const cls = rules.records[unit.type]?.class;
    return (
      unit.owner === to &&
      unit.hp > 0 &&
      typeof cls === 'string' &&
      rules.records[cls]?.military === true
    );
  });
  if (units.length < dip.JOINT_WAR_MIN_UNITS!) return { reason: 'DIP_REJECT_STRENGTH', gap: null };
  const cities = Object.values(state.cities);
  const landmass = (tile: number) => state.map.tiles[tile]?.landmass;
  const goal = new Set(
    cities.filter(({ owner }) => owner === target).map(({ tile }) => landmass(tile)),
  );
  if (
    !state.tech.civs[to]?.known.includes('tech.shipbuilding') &&
    !cities.some(({ owner, tile }) => owner === to && goal.has(landmass(tile)))
  )
    return { reason: 'DIP_REJECT_NO_PATH', gap: null };
  return { reason: aiWarGate(state, ctx, to, target, true), gap: null };
}

export function signJointWar(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  to: CivId,
  terms: Terms,
) {
  const { target } = terms;
  declare(state, ctx, from, target, to);
  declare(state, ctx, to, target, from);
  const payment = gold(terms);
  addGold(state, ctx, from, -payment, 'jointWar');
  addGold(state, ctx, to, payment, 'jointWar');
  ctx.emit(
    { type: 'TreatySigned', a: from, b: to, kind: 'jointWar', target },
    { civs: [from, to, target], tiles: [], global: false },
  );
}

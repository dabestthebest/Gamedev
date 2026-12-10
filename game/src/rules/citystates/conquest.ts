import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import { spawn } from '#rules/cities/production.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import { atWar } from '#rules/movement/zoc.ts';
import type { CivId, TechId, UnitTypeId } from '#rules/state/ids.ts';
import { civEra, knowsTech } from '#rules/tech/selectors.ts';
import { createUnit } from '#rules/units/placement.ts';
import { placeEnvoys } from './envoys.ts';
import { endConqueredQuests, issueQuest } from './quests.ts';
import { setSuzerain } from './suzerain.ts';

type Transfer = Extract<GameEvent, { type: 'CityTransferred' }>;

export function onCityStateTransfer(
  state: GameState,
  { city, from, to, how }: Transfer,
  ctx: RulesContext<Ruleset>,
) {
  const conquered = state.cityStates.states[from];
  if (how === 'captured' && conquered?.city === city) {
    conquered.envoysAtConquest = { ...conquered.envoys };
    conquered.city = null;
    setSuzerain(state, ctx, from, null);
    for (const { id } of state.civs)
      if (Object.hasOwn(conquered.envoys, id)) conquered.envoys[id] = 0;
    endConqueredQuests(state, ctx, from);
    conquered.directWars = [];
    const seat = state.civs[from]!;
    seat.alive = false;
    seat.eliminatedTurn = state.meta.turn;
    seat.capital = null;
    for (const unit of Object.values(state.units).sort((a, b) => a.id - b.id))
      if (unit.owner === from) removeUnit(state, ctx, unit, 'eliminated', to);
  }
  const restored = state.cityStates.states[to];
  if (how !== 'liberated' || !restored || state.cities[city]?.founder !== to) return;
  const seat = state.civs[to]!;
  seat.alive = true;
  seat.eliminatedTurn = null;
  seat.capital = city;
  restored.city = city;
  restored.envoysAtConquest = {};
  const era = civEra(state, ctx, from);
  const early =
    Number(ctx.rules.records[era]?.eraIndex) <
    Number(ctx.rules.records['era.renaissance']?.eraIndex);
  const cs = ctx.rules.constants.CS!;
  placeEnvoys(
    state,
    ctx,
    from,
    to,
    early ? cs.CS_LIBERATION_ENVOYS_EARLY! : cs.CS_LIBERATION_ENVOYS_LATE!,
    'liberation',
  );
}

function meleeType(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  let best: UnitTypeId = 'unit.warrior';
  let next = rules.records[best]?.upgradesTo as UnitTypeId | null | undefined;
  const visited = new Set([best]);
  while (next && !visited.has(next)) {
    visited.add(next);
    const row = rules.records[next];
    if (
      row?.class === 'uclass.melee' &&
      (row.tech === null || knowsTech(state, civ, row.tech as TechId))
    )
      best = next;
    next = row?.upgradesTo as UnitTypeId | null | undefined;
  }
  return best;
}

export function finishCityStateLiberation(
  state: GameState,
  cityState: CivId,
  ctx: RulesContext<Ruleset>,
) {
  const record = state.cityStates.states[cityState]!;
  if (record.city === null) return;
  const city = state.cities[record.city]!;
  const type = meleeType(state, ctx.rules, cityState);
  const tile = spawn(state, ctx.rules, city, type);
  if (tile !== undefined)
    createUnit(state, ctx, {
      owner: cityState,
      type,
      tile,
      cause: 'spawned',
      charges: 0,
      xpBonusPct: 0,
      movesBonus: 0,
      homeCity: null,
    });
  for (const { id, alive, kind } of state.civs) {
    const key = `${Math.min(cityState, id)}:${Math.max(cityState, id)}` as const;
    if (
      kind === 'major' &&
      alive &&
      state.diplomacy.pairs[key]?.met != null &&
      !atWar(state, id, cityState)
    )
      issueQuest(state, ctx, cityState, id);
  }
}

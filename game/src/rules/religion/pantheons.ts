import { hexSpiral, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { Effect } from '#rules/effects/types.ts';
import { addFaith } from '#rules/engine/treasury.ts';
import type { CommandHandler, RulesContext, Validation } from '#rules/engine/types.ts';
import { isPassableLand } from '#rules/map/selectors.ts';
import type { BeliefId, CivId } from '#rules/state/ids.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { createUnit, hasStackSlot } from '#rules/units/placement.ts';

const scope = (civ: CivId) => ({ civs: [civ], tiles: [], global: false });
const refuse = (reason: string): Validation => ({ ok: false, reason, params: {} });
const cost = (rules: Ruleset) => rules.constants.REL?.PANTHEON_COST ?? Infinity;
const availableStat = 'religion.pantheon_available';
const eligible = (state: Readonly<GameState>, civ: CivId) =>
  state.civs[civ]?.alive && state.civs[civ]?.kind === 'major' && !state.religion.pantheons[civ];
const taken = (state: Readonly<GameState>, belief: BeliefId) =>
  Object.values(state.religion.pantheons).includes(belief);

function choices(state: Readonly<GameState>, rules: Ruleset, civ: CivId): BeliefId[] {
  if (!eligible(state, civ) || state.civs[civ]!.faith < cost(rules)) return [];
  return ((rules.order.bel ?? []) as BeliefId[]).filter(
    (id) => rules.records[id]?.class === 'pantheon' && !taken(state, id),
  );
}

export const canFoundPantheon = (state: Readonly<GameState>, rules: Ruleset, civ: CivId) =>
  choices(state, rules, civ).length > 0;

export function settleFaith(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  { faith }: { faith?: Partial<Record<CivId, number>> },
) {
  for (const civ of state.civs) {
    if (!civ.alive || civ.kind !== 'major') continue;
    addFaith(state, ctx, civ.id, faith?.[civ.id] ?? 0, 'city yields');
    if (state.stats[civ.id]?.[availableStat] || !canFoundPantheon(state, ctx.rules, civ.id))
      continue;
    (state.stats[civ.id] ??= {})[availableStat] = 1;
    ctx.emit({ type: 'PantheonAvailable', civ: civ.id }, scope(civ.id));
  }
}

function grantBuilder(state: GameState, ctx: RulesContext<Ruleset>, civ: CivId) {
  const city = state.cities[state.civs[civ]!.capital ?? -1];
  if (!city) return;
  const { rules } = ctx;
  const type = 'unit.builder';
  const { width, height, tiles } = state.map;
  const center = toAxial(tileOffset(city.tile, width));
  const radius = rules.constants.UNIT?.GRANT_PLACE_RADIUS ?? 6;
  const destination = hexSpiral(center, radius)
    .map((hex) => tileIndex(toOffset(hex), width, height))
    .find(
      (tile) =>
        tile !== null &&
        (tiles[tile]!.owner === null || tiles[tile]!.owner === civ) &&
        isPassableLand(state, tile) &&
        !state.world.camps[tile] &&
        hasStackSlot(state, rules, civ, type, tile),
    );
  if (destination == null) return;
  createUnit(state, ctx, {
    owner: civ,
    type,
    tile: destination,
    cause: 'ability',
    charges: initialCharges(state, ctx, civ, type, Number(rules.records[type]?.charges ?? 0)),
    movesBonus: 0,
    xpBonusPct: 0,
    homeCity: null,
  });
}

export const foundPantheon: CommandHandler<CommandOf<'FoundPantheon'>, Ruleset> = {
  validate(state, { civ, belief }, { rules }) {
    if (!eligible(state, civ)) return refuse('ERR_REL_PANTHEON_OWNED');
    if (rules.records[belief]?.class !== 'pantheon') return refuse('ERR_REL_BELIEF_CLASS');
    if (taken(state, belief)) return refuse('ERR_REL_BELIEF_TAKEN');
    if (state.civs[civ]!.faith < cost(rules)) return refuse('ERR_REL_NOT_ENOUGH_FAITH');
    return { ok: true };
  },
  apply(state, { civ, belief }, ctx) {
    addFaith(state, ctx, civ, -cost(ctx.rules), 'pantheon');
    state.religion.pantheons[civ] = belief;
    const effects = (ctx.rules.records[belief]?.effects ?? []) as readonly Effect[];
    for (const effect of effects)
      if (
        effect.kind === 'grant' &&
        effect.scope === 'capital' &&
        effect.params.unit === 'unit.builder'
      )
        grantBuilder(state, ctx, civ);
    ctx.emit({ type: 'PantheonFounded', civ, belief }, scope(civ));
  },
  legal(state, civ, { rules }) {
    return choices(state, rules, civ).map((belief) => ({ type: 'FoundPantheon', civ, belief }));
  },
};

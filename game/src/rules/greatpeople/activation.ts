import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import { greatWorkSlotFor } from '#rules/culture/greatWorks.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import type { Effect, EffectTarget } from '#rules/effects/types.ts';
import type { CommandHandler, Validation } from '#rules/engine/types.ts';
import { removeUnit } from '#rules/engine/units.ts';
import { isCoastal } from '#rules/map/selectors.ts';
import type { CivId, GreatPersonId, UnitId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';

const personSite = (rules: Ruleset, person: GreatPersonId) =>
  rules.records[person]?.site as
    | {
        kind: 'anywhere' | 'ownCity' | 'coastalCity' | 'wonderSite' | 'greatWorkSlot';
        district: string | null;
      }
    | null
    | undefined;

export function meetsSite(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  person: GreatPersonId,
) {
  const site = personSite(rules, person);
  const has = (district: string) =>
    activeDistricts(state, rules, city.id).some(
      ({ type }) => baseDistrictType(rules, type) === district,
    );
  switch (site?.kind) {
    case 'ownCity':
      return !site.district || has(site.district);
    case 'coastalCity':
      return (
        isCoastal(state, city.tile) ||
        Object.values(state.districts.byTile).some(
          ({ city: owner, complete, type }) =>
            owner === city.id && complete && baseDistrictType(rules, type) === 'dist.harbor',
        )
      );
    case 'wonderSite':
      return Object.values(state.wonders.sites).some((entry) => entry.city === city.id);
    case 'greatWorkSlot':
      return greatWorkSlotFor(state, rules, city.id) !== null;
    default:
      return true;
  }
}

function cityAt(state: Readonly<GameState>, tile: number) {
  const city = state.map.tiles[tile]?.city;
  return city == null ? undefined : state.cities[city];
}

function validateActivation(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  id: UnitId,
): Validation {
  const unit = state.units[id];
  const person = state.greatPeople.units[id]?.person;
  if (!person || !unit || unit.owner !== civ)
    return { ok: false, reason: 'ERR_GP_NOT_GREAT_PERSON', params: {} };
  const site = personSite(rules, person);
  if (!site) return { ok: false, reason: 'ERR_GP_NOT_GREAT_PERSON', params: {} };
  if (unit.moves <= 0) return { ok: false, reason: 'ERR_GP_NO_MOVES', params: {} };
  const city = cityAt(state, unit.tile);
  return site.kind === 'anywhere' || (city?.owner === civ && meetsSite(state, rules, city, person))
    ? { ok: true }
    : { ok: false, reason: 'ERR_GP_SITE', params: { site: site.kind, district: site.district } };
}

function activationEffect(kind: string, params: Effect['params'], scope: Effect['scope']): Effect {
  switch (kind) {
    case 'gold':
    case 'culture':
    case 'building':
    case 'science':
    case 'wonderProduction':
    case 'tiles':
    case 'greatWork':
      return { kind, scope, params, when: [] };
    case 'envoys':
      return { kind: 'grant', scope, params: { what: kind, ...params }, when: [] };
    default:
      return { kind: 'grant', scope, params: { kind, ...params }, when: [] };
  }
}

export const activateGreatPerson: CommandHandler<CommandOf<'ActivateGreatPerson'>, Ruleset> = {
  validate(state, { civ, unit }, { rules }) {
    return validateActivation(state, rules, civ, unit);
  },
  apply(state, { civ, unit: id }, ctx) {
    const unit = state.units[id]!;
    const { tile } = unit;
    const { person } = state.greatPeople.units[id]!;
    const row = ctx.rules.records[person]!;
    const city =
      personSite(ctx.rules, person)?.kind === 'anywhere' ? null : cityAt(state, tile)!.id;
    const audience = { civs: [civ], tiles: [tile], global: false };
    ctx.emit({ type: 'GreatPersonActivated', civ, person, unit: id, tile }, audience);
    const grants = row.grants as Record<string, Effect['params']>[];
    for (const grant of grants) {
      for (const [kind, params] of Object.entries(grant)) {
        const target: EffectTarget =
          kind === 'promote' || kind === 'heal'
            ? { kind: 'tile', tile, civ }
            : city === null
              ? { kind: 'civ', civ }
              : { kind: 'city', city };
        const scope = target.kind === 'tile' ? 'unitsInRange' : city === null ? 'civ' : 'thisCity';
        ctx.emit(
          {
            type: 'EffectGranted',
            target,
            source: { kind: 'greatPerson', id: person, civ, city },
            effect: activationEffect(kind, params, scope),
          },
          { civs: [civ], tiles: [], global: false },
        );
      }
    }
    removeUnit(state, ctx, unit, 'consumed', null);
  },
  legal(state, civ, { rules }) {
    return Object.keys(state.greatPeople.units)
      .map(Number)
      .sort((a, b) => a - b)
      .filter((unit) => validateActivation(state, rules, civ, unit).ok)
      .map((unit) => ({ type: 'ActivateGreatPerson', civ, unit }));
  },
};

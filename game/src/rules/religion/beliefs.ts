import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { activeBuildings } from '#rules/cities/specialists.ts';
import { hasRuleset } from '#rules/culture/effects.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import { conditionEvaluators } from '#rules/effects/_generated/kinds.ts';
import type { ActiveEffect, Effect, EffectProvider } from '#rules/effects/types.ts';
import type { ItemGate } from '#rules/engine/types.ts';
import type { ReligionId, TechId } from '#rules/state/ids.ts';
import { majority } from './followers.ts';
import { foundedReligion } from './founding.ts';

function beliefEffects(
  rules: Ruleset,
  religion: ReligionId,
  state: Readonly<GameState>,
  cls: string[],
) {
  return (state.religion.religions[religion]?.beliefs ?? []).flatMap((id) =>
    cls.includes(String(rules.records[id]?.class))
      ? ((rules.records[id]?.effects ?? []) as Effect[]).map((effect) => ({ id, effect }))
      : [],
  );
}

const shrineAndTemple = {
  effect: {
    kind: 'purchase.allow',
    scope: 'allCities',
    params: { items: ['bld.shrine', 'bld.temple'], currency: 'faith' },
    when: [],
  },
  source: { kind: 'system', id: 'religion', civ: null, city: null },
} satisfies ActiveEffect;

export const cityBeliefEffects: EffectProvider = (state, { rules }, target) => {
  if (!hasRuleset(rules)) return [];
  if (target.kind === 'civ') return founderEffects(state, rules, target.civ);
  if (target.kind !== 'city') return [];
  const city = state.cities[target.city];
  const religion = majority(state, target.city);
  if (!city) return [];
  const buildings = religion
    ? activeBuildings(state, rules, city).flatMap(({ id }) => {
        const base = rules.records[id]?.replaces;
        return typeof base === 'string' ? [id, base] : [id];
      })
    : [];
  const following = (
    religion ? beliefEffects(rules, religion, state, ['follower', 'worship']) : []
  ).flatMap<ActiveEffect>(({ id, effect }) =>
    effect.when.every(
      ({ kind, params }) =>
        kind === 'city.hasActiveBuilding' &&
        typeof params.building === 'string' &&
        conditionEvaluators['city.hasActiveBuilding']({ building: params.building }, buildings),
    )
      ? [
          {
            effect: { ...effect, when: [] },
            source: { kind: 'belief' as const, id, civ: null, city: city.id },
          },
        ]
      : [],
  );
  if (
    state.civs[city.owner]?.kind === 'major' &&
    activeDistricts(state, rules, city.id).some(
      ({ type }) => baseDistrictType(rules, type) === 'dist.holy_site',
    )
  )
    following.push(shrineAndTemple);
  const founded = foundedReligion(state, city.owner);
  if (!founded || !state.civs[city.owner]?.alive) return following;
  return [
    ...following,
    ...beliefEffects(rules, founded.id, state, ['enhancer'])
      .filter(({ effect }) => effect.scope === 'allCities')
      .map(({ id, effect }) => ({
        effect,
        source: { kind: 'belief' as const, id, civ: city.owner, city: null },
      })),
  ];
};

export const unitBeliefEffects: EffectProvider = (state, { rules }, target) => {
  if (!hasRuleset(rules) || target.kind !== 'unit') return [];
  const unit = state.units[target.unit];
  if (!unit || !state.civs[unit.owner]?.alive) return [];
  const cls = rules.records[String(rules.records[unit.type]?.class)];
  const religion = foundedReligion(state, unit.owner);
  if (!religion || cls?.military !== true) return [];
  return beliefEffects(rules, religion.id, state, ['enhancer'])
    .filter(({ effect }) => effect.scope === 'units' && effect.kind === 'combat.strength')
    .map(({ id, effect }) => ({
      effect,
      source: { kind: 'belief', id, civ: unit.owner, city: null },
    }));
};

function founderEffects(state: Readonly<GameState>, rules: Ruleset, civ: number) {
  const religion = foundedReligion(state, civ);
  if (!religion || !state.civs[civ]?.alive) return [];
  const known = state.tech.civs[civ]?.known ?? [];
  let following = 0;
  let foreignFollowers = 0;
  for (const city of Object.values(state.cities)) {
    const record = state.religion.cities[city.id];
    if (record?.majority === religion.id) following++;
    if (city.owner !== civ) foreignFollowers += record?.followers[religion.id] ?? 0;
  }
  return beliefEffects(rules, religion.id, state, ['founder'])
    .flatMap<ActiveEffect>(({ id, effect }) => {
      if (
        !effect.when.every(
          ({ kind, params }) => kind === 'owner.knowsTech' && known.includes(params.tech as TechId),
        )
      )
        return [];
      const { yield: kind, amount, per } = effect.params;
      const value =
        effect.kind === 'yield.perFollowingCity' && typeof amount === 'number'
          ? amount * following
          : effect.kind === 'yield.perForeignFollowers' && typeof per === 'number'
            ? Math.floor(foreignFollowers / per) * 10
            : 0;
      return value
        ? [
            {
              effect: {
                ...effect,
                kind: 'yield.flat',
                params: { yield: kind!, amount: value },
                when: [],
              },
              source: { kind: 'belief' as const, id, civ, city: null },
            },
          ]
        : [];
    })
    .concat(
      beliefEffects(rules, religion.id, state, ['enhancer'])
        .filter(({ effect }) => effect.scope === 'civ' && effect.kind === 'unitCap.flat')
        .map(({ id, effect }) => ({
          effect,
          source: { kind: 'belief' as const, id, civ, city: null },
        })),
    );
}

export const gateWorshipBuilding: ItemGate = (state, { rules }, city, item, mode) => {
  if (!hasRuleset(rules) || item.kind !== 'building') return null;
  const belief = rules.records[item.id]?.belief;
  if (typeof belief !== 'string') return null;
  const sites = Object.values(state.districts.byTile).filter((district) => district.city === city);
  if (sites.some(({ buildings }) => buildings.some(({ id }) => rules.records[id]?.belief)))
    return { ok: false, reason: 'ERR_CITY_NOT_BUILDABLE', params: {} };
  const religion = majority(state, city);
  if (
    religion &&
    state.religion.religions[religion]?.beliefs.some((id) => id === belief) &&
    activeDistricts(state, rules, city).some(
      ({ type, buildings }) =>
        baseDistrictType(rules, type) === 'dist.holy_site' &&
        buildings.some(({ id, pillaged }) => id === 'bld.temple' && !pillaged),
    )
  )
    return null;
  return mode === 'complete'
    ? 'blocked'
    : { ok: false, reason: 'ERR_CITY_NOT_BUILDABLE', params: {} };
};

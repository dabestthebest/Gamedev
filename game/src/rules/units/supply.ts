import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, ResourceId, UnitTypeId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { availableCopies } from '#rules/tiles/resources.ts';

export function requiredResource(rules: Ruleset, type: UnitTypeId) {
  const resource = rules.records[type]?.resource as ResourceId | null | undefined;
  return resource && rules.records[resource]?.class === 'strategic' ? resource : null;
}

export function isUnsupplied(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, unit: Unit) {
  return (
    requiredResource(ctx.rules, unit.type) !== null &&
    shortages(state, ctx, unit.owner).some(({ unsupplied }) => unsupplied.includes(unit.id))
  );
}

const multiplier = (state: Readonly<GameState>, rules: Ruleset) =>
  state.meta.strategicSlotsPerSource ?? rules.constants.UNIT?.SLOTS_PER_SOURCE_LOW_SUPPLY ?? 4;

function holders(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  const levied = new Set(
    Object.values(state.cityStates.states).flatMap(({ levy }) =>
      levy?.by === civ && levy.until > state.meta.turn ? levy.units : [],
    ),
  );
  const groups = new Map<ResourceId, Unit[]>();
  for (const unit of Object.values(state.units)) {
    if (unit.owner !== civ || unit.hp <= 0 || levied.has(unit.id)) continue;
    const resource = requiredResource(rules, unit.type);
    if (!resource) continue;
    const existing = groups.get(resource);
    if (existing) existing.push(unit);
    else groups.set(resource, [unit]);
  }
  return groups;
}

export function canSupplyUnit(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  type: UnitTypeId,
) {
  const resource = requiredResource(ctx.rules, type);
  if (!resource || state.civs[civ]?.kind !== 'major') return true;
  return hasFreeResourceSlot(state, ctx, civ, resource);
}

export function hasFreeResourceSlot(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  resource: ResourceId,
  reserved = 0,
) {
  if (state.civs[civ]?.kind !== 'major' || ctx.rules.records[resource]?.class !== 'strategic')
    return false;
  return (
    (holders(state, ctx.rules, civ).get(resource)?.length ?? 0) + reserved <
    (availableCopies(state, ctx, civ)[resource] ?? 0) * multiplier(state, ctx.rules)
  );
}

export function shortages(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  return supplyStatus(state, ctx, civ).shortages;
}

export function strategicCapacity(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  copies: ReturnType<typeof availableCopies>,
) {
  const byResource = holders(state, ctx.rules, civ);
  return new Map(
    ((ctx.rules.order.res ?? []) as readonly ResourceId[])
      .filter((id) => ctx.rules.records[id]?.class === 'strategic')
      .map((id) => [
        id,
        {
          slots: (copies[id] ?? 0) * multiplier(state, ctx.rules),
          used: byResource.get(id)?.length ?? 0,
        },
      ]),
  );
}

export function supplyStatus(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  if (state.civs[civ]?.kind !== 'major') return { gated: 0, shortages: [] };
  const byResource = holders(state, ctx.rules, civ);
  if (!byResource.size) return { gated: 0, shortages: [] };
  const copies = availableCopies(state, ctx, civ);
  const short = ((ctx.rules.order.res ?? []) as readonly ResourceId[]).flatMap((resource) => {
    const units = byResource.get(resource) ?? [];
    const slots = (copies[resource] ?? 0) * multiplier(state, ctx.rules);
    return units.length > slots
      ? [
          {
            resource,
            unsupplied: units
              .sort((a, b) => a.id - b.id)
              .slice(slots)
              .map(({ id }) => id),
          },
        ]
      : [];
  });
  return {
    gated: [...byResource.values()].reduce((sum, units) => sum + units.length, 0),
    shortages: short,
  };
}

import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import type { City } from '#rules/state/types.ts';
import { breakdownPart } from '#rules/tiles/selectors.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { isUnsupplied } from '#rules/units/supply.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import { combatConstant as number, hostile, standingWalls } from './cityDefense.ts';
import {
  allianceStrength,
  beliefStrength,
  damage,
  defenseBase,
  difficultyStrength,
  drawCombat,
  strengthBreakdown,
  terrainDefense,
  localStrength,
  woundPenalty,
  unitDefender,
} from './math.ts';

export type Strike = CommandOf<'CityStrike'> | CommandOf<'EncampmentStrike'>;
const fail = (reason: string) => ({ ok: false as const, reason, params: {} });

function inspect(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, cmd: Strike) {
  const district =
    cmd.type === 'EncampmentStrike' ? state.districts.byTile[cmd.district] : undefined;
  const city =
    cmd.type === 'CityStrike' ? state.cities[cmd.city] : state.cities[district?.city ?? -1];
  if (
    !city ||
    city.owner !== cmd.civ ||
    !standingWalls(city) ||
    (cmd.type === 'EncampmentStrike' &&
      (district?.type !== 'dist.encampment' ||
        !district.complete ||
        district.pillaged ||
        district.hp <= 0))
  )
    return fail('ERR_COMBAT_CANNOT_STRIKE');
  const source = district ?? city;
  if (source.strikeTurn === state.meta.turn) return fail('ERR_COMBAT_STRIKE_USED');
  if (!state.map.tiles[cmd.target] || !isVisible(ctx, cmd.civ, cmd.target))
    return fail('ERR_COMBAT_TARGET_NOT_VISIBLE');
  const axial = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  const targetDistrict = state.districts.byTile[cmd.target];
  const targetCityId = state.map.tiles[cmd.target]!.city;
  if (
    hexDistance(axial(source.tile), axial(cmd.target)) >
      number(ctx.rules, 'CITY_STRIKE_RANGE', 2) ||
    (targetCityId !== null && state.cities[targetCityId]?.tile === cmd.target) ||
    (targetDistrict?.type === 'dist.encampment' &&
      targetDistrict.complete &&
      !targetDistrict.pillaged &&
      targetDistrict.hp > 0)
  )
    return fail('ERR_COMBAT_INVALID_TARGET');
  const defender = unitDefender(state, ctx.rules, cmd.target, cmd.civ);
  if (!defender) return fail('ERR_COMBAT_INVALID_TARGET');
  if (!hostile(state, cmd.civ, defender.owner)) return fail('ERR_COMBAT_NOT_AT_WAR');
  return { ok: true as const, source, city, defender };
}

export function cityStrikeBase(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  tile: number,
) {
  const { rules } = ctx;
  const majors = state.civs.filter(({ alive, kind }) => alive && kind === 'major');
  const own = state.civs[city.owner];
  const ranged = (rules.order.unit ?? []).reduce(
    (best, id) => {
      const row = rules.records[id]!;
      if (row.class !== 'uclass.ranged' || typeof row.rs !== 'number') return best;
      if (row.civ != null && (own?.kind !== 'major' || row.civ !== own.civType)) return best;
      const knows = (civ: number) => state.tech.civs[civ]?.known.some((tech) => tech === row.tech);
      if (
        row.tech != null &&
        !(own?.kind === 'major'
          ? knows(city.owner)
          : majors.filter(({ id }) => knows(id)).length * 2 >= majors.length)
      )
        return best;
      return Math.max(best, row.rs);
    },
    number(rules, 'CITY_STRIKE_MIN_RS', 15),
  );
  const attack = [breakdownPart('BD_COMBAT_BASE', ranged)];
  if (
    Object.values(state.units).some(
      (unit) =>
        unit.owner === city.owner &&
        unit.tile === tile &&
        !unit.embarked &&
        unitSlot(rules, unit.type) === 'military' &&
        rules.records[unit.type]?.strikeSupport === true,
    )
  )
    attack.push(
      breakdownPart('BD_COMBAT_GARRISON_STRIKE', number(rules, 'GARRISON_STRIKE_BONUS', 5), 'add'),
    );
  return attack;
}

function structureStrikeStrength(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  tile: number,
  target: number,
) {
  return strengthBreakdown([
    ...cityStrikeBase(state, ctx, city, tile),
    ...allianceStrength(state, ctx, city.owner, target),
    ...difficultyStrength(state, ctx, city.owner, target),
  ]);
}

type Fight = Extract<ReturnType<typeof inspect>, { ok: true }>;
function strengths(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  { source, city, defender }: Fight,
) {
  const { rules } = ctx;
  const defense = [breakdownPart('BD_COMBAT_BASE', defenseBase(state, rules, defender))];
  const add = (label: string, value: number) => {
    if (value) defense.push(breakdownPart(label, value, 'add'));
  };
  terrainDefense(state, rules, defender, add);
  if (isUnsupplied(state, ctx, defender))
    add('BD_COMBAT_SHORTAGE', -number(rules, 'SHORTAGE_PENALTY', 10));
  if (rules.records[defender.type]?.class === 'uclass.siege')
    add('BD_COMBAT_SIEGE_STRIKE', number(rules, 'SIEGE_VS_STRIKE_BONUS', 10));
  defense.push(...localStrength(state, ctx, defender));
  defense.push(...beliefStrength(state, ctx, defender, source.tile, 'defend'));
  defense.push(...allianceStrength(state, ctx, defender.owner, city.owner));
  defense.push(...difficultyStrength(state, ctx, defender.owner, city.owner));
  add('BD_COMBAT_WOUNDS', -woundPenalty(rules, defender.hp, number(rules, 'UNIT_MAX_HP', 100)));
  return {
    attacker: structureStrikeStrength(state, ctx, city, source.tile, defender.owner),
    defender: strengthBreakdown(defense),
  };
}

function outcome(
  state: Readonly<GameState>,
  rules: Ruleset,
  fight: Fight,
  delta: number,
  roll: number,
) {
  const { source, defender } = fight;
  const hit = damage(rules, defender.hp, delta, roll);
  const hpAfter = defender.hp - hit;
  const xp =
    hpAfter > 0 && state.civs[defender.owner]?.kind !== 'cityState'
      ? Math.min(
          number(rules, 'XP_MAX', 100) - defender.xp,
          Math.floor((number(rules, 'XP_DEFEND_CITY', 2) * (100 + defender.xpBonusPct)) / 100),
        )
      : 0;
  return {
    wallsDamage: 0,
    attacker: { hpAfter: source.hp, damage: 0, xp: 0 },
    defender: { hpAfter, damage: hit, xp },
  };
}

export function predictStrike(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, cmd: Strike) {
  const fight = inspect(state, ctx, cmd);
  if (!fight.ok) return null;
  const strength = strengths(state, ctx, fight);
  const estimate = (roll: number) =>
    outcome(state, ctx.rules, fight, strength.attacker.total - strength.defender.total, roll);
  const low = estimate(90);
  const expected = estimate(100);
  const high = estimate(110);
  return {
    strength,
    low,
    expected,
    high,
    expectedDamage: expected.defender.damage,
    kill:
      low.defender.hpAfter === 0
        ? 'certain'
        : high.defender.hpAfter === 0
          ? 'possible'
          : 'impossible',
  };
}

export function strike<T extends Strike['type']>(
  type: T,
): CommandHandler<Extract<Strike, { type: T }>, Ruleset> {
  return {
    validate(state, cmd, ctx) {
      const fight = inspect(state, ctx, cmd);
      return fight.ok ? { ok: true } : fight;
    },
    legal(state, civ, ctx) {
      const sources =
        type === 'CityStrike'
          ? Object.values(state.cities)
              .filter((city) => city.owner === civ)
              .map(({ id }) => ({ city: id }))
          : Object.values(state.districts.byTile)
              .filter(
                (district) =>
                  district.type === 'dist.encampment' && state.cities[district.city]?.owner === civ,
              )
              .map(({ tile }) => ({ district: tile }));
      const targets = [
        ...new Set(
          Object.values(state.units)
            .filter((unit) => unit.owner !== civ)
            .map(({ tile }) => tile),
        ),
      ].sort((a, b) => a - b);
      return sources
        .flatMap((source) =>
          targets.map(
            (target) => ({ type, civ, target, ...source }) as Extract<Strike, { type: T }>,
          ),
        )
        .filter((cmd) => inspect(state, ctx, cmd).ok);
    },
    apply(state, cmd, ctx) {
      const fight = inspect(state, ctx, cmd);
      if (!fight.ok) throw new Error(fight.reason);
      const { source, city, defender } = fight;
      const strength = strengths(state, ctx, fight);
      const roll = drawCombat(state, ctx.rules);
      const result = outcome(
        state,
        ctx.rules,
        fight,
        strength.attacker.total - strength.defender.total,
        roll,
      );
      const scope = {
        tiles: [source.tile, defender.tile],
        civs: [city.owner, defender.owner],
        global: false,
      };
      ctx.emit(
        {
          type: 'CombatResolved',
          kind: cmd.type === 'CityStrike' ? 'cityStrike' : 'encampmentStrike',
          attacker: {
            kind: cmd.type === 'CityStrike' ? 'city' : 'district',
            id: cmd.type === 'CityStrike' ? city.id : source.tile,
            civ: city.owner,
            tile: source.tile,
            unitType: null,
            strength: strength.attacker.total,
            hpBefore: source.hp,
            ...result.attacker,
            killed: false,
          },
          defender: {
            kind: 'unit',
            id: defender.id,
            civ: defender.owner,
            tile: defender.tile,
            unitType: defender.type,
            strength: strength.defender.total,
            hpBefore: defender.hp,
            ...result.defender,
            killed: result.defender.hpAfter === 0,
          },
          rolls: [roll],
          wallsDamage: 0,
        },
        scope,
      );
      source.strikeTurn = state.meta.turn;
      defender.hp = result.defender.hpAfter;
      defender.xp += result.defender.xp;
      if (defender.hp === 0) {
        delete state.units[defender.id];
        ctx.emit(
          {
            type: 'UnitRemoved',
            owner: defender.owner,
            unit: defender.id,
            unitType: defender.type,
            tile: defender.tile,
            cause: 'killed',
            by: city.owner,
          },
          scope,
        );
      }
    },
  };
}

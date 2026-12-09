import { COMBAT_BASE_X100 } from '#core/_generated/tables.ts';
import { clamp, roundHalfUp } from '#core/fixed.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { int } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { isPassableLand, neighbours, riverBetween } from '#rules/map/selectors.ts';
import type { Unit } from '#rules/state/types.ts';
import { breakdownPart } from '#rules/tiles/selectors.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import { cityMaxHp, hostile, urbanWalls, wallTier } from './cityDefense.ts';

type Attack = CommandOf<'MeleeAttack'> | CommandOf<'RangedAttack'>;
const unitClass = (rules: Ruleset, unit: Unit) => rules.records[unit.type]?.class;
const number = (rules: Ruleset, key: string, fallback: number) =>
  rules.constants.UNIT?.[key] ?? fallback;
const cavalry = (value: unknown) =>
  value === 'uclass.light_cavalry' || value === 'uclass.heavy_cavalry';
const rangedClass = (value: unknown) => value === 'uclass.ranged' || value === 'uclass.siege';
const fail = (reason: string) => ({ ok: false as const, reason, params: {} });

function inspect(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, cmd: Attack) {
  const { rules } = ctx;
  const attacker = state.units[cmd.unit];
  const melee = cmd.type === 'MeleeAttack';
  if (
    !attacker ||
    attacker.owner !== cmd.civ ||
    unitSlot(rules, attacker.type) !== 'military' ||
    attacker.embarked ||
    melee === rangedClass(unitClass(rules, attacker))
  )
    return fail('ERR_COMBAT_CANNOT_ATTACK');
  if (attacker.moves <= 0 || attacker.attacksThisTurn >= number(rules, 'ATTACKS_PER_TURN', 1))
    return fail('ERR_COMBAT_NO_ATTACKS');
  const bombard = unitClass(rules, attacker) === 'uclass.siege';
  if (bombard && attacker.movedTurn === state.meta.turn) return fail('ERR_COMBAT_SIEGE_MOVED');
  const tile = state.map.tiles[cmd.target];
  if (!tile) return fail('ERR_COMBAT_INVALID_TARGET');
  const data = rules.records[attacker.type]!;
  const range = melee ? 1 : typeof data.range === 'number' ? data.range : 0;
  const axial = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  const distance = hexDistance(axial(attacker.tile), axial(cmd.target));
  if (distance === 0 || distance > range) return fail('ERR_COMBAT_OUT_OF_RANGE');
  if (!melee && !isVisible(ctx, cmd.civ, cmd.target)) return fail('ERR_COMBAT_TARGET_NOT_VISIBLE');
  if (
    !isPassableLand(state, cmd.target) ||
    state.districts.byTile[cmd.target]?.type === 'dist.encampment'
  )
    return fail('ERR_COMBAT_INVALID_TARGET');
  const center = tile.city === null ? undefined : state.cities[tile.city];
  const city = center?.tile === cmd.target ? center : undefined;
  const defender =
    city ??
    Object.values(state.units).find(
      (unit) =>
        unit.tile === cmd.target &&
        unit.owner !== cmd.civ &&
        !unit.embarked &&
        unitSlot(rules, unit.type) === 'military',
    );
  if (!defender) return fail('ERR_COMBAT_INVALID_TARGET');
  const a = cmd.civ;
  const b = defender.owner;
  if (!hostile(state, a, b)) return fail('ERR_COMBAT_NOT_AT_WAR');
  if (city?.hp === 0) return fail('ERR_COMBAT_INVALID_TARGET');
  const baseA = data[melee ? 'cs' : bombard ? 'bombard' : 'rs'];
  const meleeClass = (cls: unknown) => cls === 'uclass.melee' || cls === 'uclass.anti_cavalry';
  const known = state.tech.civs[b]?.known ?? [];
  const baseB =
    'type' in defender
      ? rules.records[defender.type]?.cs
      : Math.max(
          0,
          ...(rules.order.unit ?? []).map((id) => {
            const row = rules.records[id]!;
            return meleeClass(row.class) &&
              (row.civ == null || row.civ === state.civs[b]?.civType) &&
              (row.tech == null || known.some((tech) => tech === row.tech)) &&
              typeof row.cs === 'number'
              ? row.cs
              : 0;
          }),
        );
  if (typeof baseA !== 'number' || typeof baseB !== 'number' || baseA <= 0 || baseB <= 0)
    return fail('ERR_COMBAT_CANNOT_ATTACK');
  return { ok: true as const, attacker, defender, baseA, baseB, melee, bombard };
}

type Fight = Extract<ReturnType<typeof inspect>, { ok: true }>;
function strengths(state: Readonly<GameState>, rules: Ruleset, fight: Fight) {
  const { attacker, defender, melee, bombard, baseA, baseB } = fight;
  const acrossRiver = melee && riverBetween(state, attacker.tile, defender.tile);
  function describe(unit: Unit, opponent: Fight['defender'], base: number, defending: boolean) {
    const parts = [breakdownPart('BD_COMBAT_BASE', base)];
    const add = (label: string, value: number) => {
      if (value) parts.push(breakdownPart(label, value, 'add'));
    };
    const cls = unitClass(rules, unit);
    const opposing = 'type' in opponent ? unitClass(rules, opponent) : undefined;
    if (melee && cls === 'uclass.melee' && opposing === 'uclass.anti_cavalry')
      add('BD_COMBAT_CLASS', number(rules, 'MELEE_VS_ANTICAV_BONUS', 5));
    if (melee && cls === 'uclass.anti_cavalry' && cavalry(opposing))
      add('BD_COMBAT_CLASS', number(rules, 'ANTICAV_VS_CAVALRY_BONUS', 10));
    if (defending) {
      const tile = state.map.tiles[unit.tile]!;
      if (tile.relief === 'hills') add('BD_COMBAT_HILLS', 3);
      if (tile.feature === 'feat.woods' || tile.feature === 'feat.rainforest')
        add('BD_COMBAT_FEATURE', 3);
      if (tile.feature === 'feat.marsh' || tile.feature === 'feat.floodplains')
        add('BD_COMBAT_FEATURE', -2);
      if (acrossRiver) add('BD_COMBAT_RIVER', number(rules, 'RIVER_DEFENCE_BONUS', 5));
      const fort = tile.improvement === 'imp.fort' && !tile.pillaged;
      if (
        (fort || unit.fortifyTurns >= 1) &&
        (cls === 'uclass.melee' ||
          cls === 'uclass.anti_cavalry' ||
          cls === 'uclass.ranged' ||
          cls === 'uclass.siege')
      )
        add('BD_COMBAT_FORTIFIED', number(rules, 'FORTIFY_BONUS', 4));
      if (fort) add('BD_COMBAT_FORT', number(rules, 'FORT_DEFENCE_BONUS', 4));
    }
    if (melee && 'type' in opponent && (defending || !acrossRiver)) {
      const around = neighbours(state, opponent.tile);
      const count = Object.values(state.units).filter(
        (ally) =>
          ally.owner === unit.owner &&
          ally.id !== unit.id &&
          !ally.embarked &&
          unitSlot(rules, ally.type) === 'military' &&
          around.includes(ally.tile),
      ).length;
      add(
        defending ? 'BD_COMBAT_SUPPORT' : 'BD_COMBAT_FLANKING',
        count * number(rules, defending ? 'SUPPORT_BONUS' : 'FLANKING_BONUS', 2),
      );
    }
    if (!defending && bombard && 'type' in opponent)
      add('BD_COMBAT_BOMBARD', -number(rules, 'BOMBARD_VS_UNIT_PENALTY', 17));
    if (!defending && cls === 'uclass.ranged' && !('type' in opponent))
      add('BD_COMBAT_RANGED_STRUCTURE', -number(rules, 'RANGED_VS_STRUCTURE_PENALTY', 17));
    if (!defending && acrossRiver && !('type' in opponent))
      add('BD_COMBAT_RIVER', -number(rules, 'RIVER_DEFENCE_BONUS', 5));
    const pctHp = Math.floor((100 * unit.hp) / number(rules, 'UNIT_MAX_HP', 100));
    add(
      'BD_COMBAT_WOUNDS',
      -Math.min(number(rules, 'WOUND_PENALTY_MAX', 10), Math.floor((105 - pctHp) / 10)),
    );
    return { unit: 'int' as const, parts, total: parts.reduce((sum, part) => sum + part.value, 0) };
  }
  if (!('type' in defender)) {
    const garrison = Object.values(state.units).find(({ owner, tile, type, embarked }) => {
      const cls = rules.records[type]?.class;
      return (
        owner === defender.owner &&
        tile === defender.tile &&
        !embarked &&
        (cls === 'uclass.melee' || cls === 'uclass.anti_cavalry')
      );
    });
    const base = Math.max(
      baseB - number(rules, 'CITY_UNIT_OFFSET', 10),
      garrison ? Number(rules.records[garrison.type]?.cs ?? 0) : 0,
    );
    const districtCount = Object.values(state.districts.byTile).filter(
      (district) =>
        district.city === defender.id &&
        district.complete &&
        rules.records[district.type]?.specialty === true,
    ).length;
    const wallBonus =
      defender.wallHp > 0 && !urbanWalls(state, defender.owner)
        ? wallTier(state, defender) * number(rules, 'WALL_CS_PER_TIER', 3)
        : 0;
    const parts = [
      breakdownPart('BD_COMBAT_BASE', base),
      breakdownPart('BD_COMBAT_WALLS', wallBonus, 'add'),
      breakdownPart('BD_COMBAT_DISTRICTS', districtCount * number(rules, 'DISTRICT_CS', 2), 'add'),
      breakdownPart(
        'BD_COMBAT_HILLS',
        state.map.tiles[defender.tile]?.relief === 'hills' ? number(rules, 'HILLS_CITY_CS', 3) : 0,
        'add',
      ),
      breakdownPart(
        'BD_COMBAT_CAPITAL',
        state.districts.byTile[defender.tile]?.buildings.some(({ id }) => id === 'bld.palace')
          ? number(rules, 'CAPITAL_CS', 3)
          : 0,
        'add',
      ),
      breakdownPart(
        'BD_COMBAT_WOUNDS',
        -Math.min(
          number(rules, 'WOUND_PENALTY_MAX', 10),
          Math.floor((105 - Math.floor((100 * defender.hp) / cityMaxHp(rules))) / 10),
        ),
        'add',
      ),
    ];
    const total = parts.reduce((sum, part) => sum + part.value, 0);
    if (total < 1) parts.push(breakdownPart('clamp', 1 - total, 'clamp'));
    return {
      attacker: describe(attacker, defender, baseA, false),
      defender: {
        unit: 'int' as const,
        parts,
        total: Math.max(1, total),
      },
    };
  }
  return {
    attacker: describe(attacker, defender, baseA, false),
    defender: describe(defender, attacker, baseB, true),
  };
}

function outcome(
  state: Readonly<GameState>,
  rules: Ruleset,
  fight: Fight,
  delta: number,
  hit: number,
  retaliation: number,
) {
  const { attacker, defender, melee, bombard, baseA, baseB } = fight;
  function damage(hp: number, margin: number, roll: number) {
    const base = COMBAT_BASE_X100[clamp(margin, -100, 100) + 100]!;
    return Math.min(
      hp,
      Math.max(number(rules, 'COMBAT_MIN_DAMAGE', 1), roundHalfUp(base * roll, 10000)),
    );
  }
  const cls = unitClass(rules, attacker);
  const standing = !('type' in defender) && defender.wallHp > 0;
  const ancient =
    !('type' in defender) && !urbanWalls(state, defender.owner) && wallTier(state, defender) === 1;
  const rate = bombard
    ? 100
    : cls === 'uclass.ranged'
      ? 50
      : (cls === 'uclass.melee' || cls === 'uclass.anti_cavalry') && ancient
        ? 50
        : 15;
  const wallsDamage = standing
    ? Math.min(defender.wallHp, Math.max(1, roundHalfUp(damage(Infinity, delta, hit) * rate, 100)))
    : 0;
  const defenderHp = standing ? defender.hp : defender.hp - damage(defender.hp, delta, hit);
  const attackerHp = melee
    ? Math.max(defenderHp === 0 ? 1 : 0, attacker.hp - damage(attacker.hp, -delta, retaliation))
    : attacker.hp;
  function xp(
    unit: Unit,
    hp: number,
    opposingHp: number,
    own: number,
    other: number,
    attacking: boolean,
  ) {
    if (!hp) return 0;
    const ratio = roundHalfUp(
      other * (opposingHp === 0 ? number(rules, 'XP_KILL_MULT', 2) : 1),
      own,
    );
    const base = Math.min(
      number(rules, 'XP_PER_COMBAT_MAX', 8),
      ratio +
        number(rules, melee ? 'XP_MELEE_BONUS' : 'XP_RANGED_BONUS', melee ? 2 : 1) +
        (attacking ? number(rules, 'XP_ATTACKER_BONUS', 1) : 0),
    );
    return Math.min(
      number(rules, 'XP_MAX', 100) - unit.xp,
      Math.floor((base * (100 + unit.xpBonusPct)) / 100),
    );
  }
  return {
    wallsDamage,
    attacker: {
      hpAfter: attackerHp,
      damage: attacker.hp - attackerHp,
      xp:
        'type' in defender
          ? xp(attacker, attackerHp, defenderHp, baseA, baseB, true)
          : attackerHp > 0 && state.civs[attacker.owner]?.kind !== 'cityState'
            ? Math.min(
                number(rules, 'XP_MAX', 100) - attacker.xp,
                Math.floor(
                  (number(
                    rules,
                    defenderHp === 0 ? 'XP_CITY_ZERO' : 'XP_ATTACK_CITY',
                    defenderHp === 0 ? 10 : 3,
                  ) *
                    (100 + attacker.xpBonusPct)) /
                    100,
                ),
              )
            : 0,
    },
    defender: {
      hpAfter: defenderHp,
      damage: defender.hp - defenderHp,
      xp: 'type' in defender ? xp(defender, defenderHp, attackerHp, baseB, baseA, false) : 0,
    },
  };
}

export function predict(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, cmd: Attack) {
  const fight = inspect(state, ctx, cmd);
  if (!fight.ok) return null;
  const strength = strengths(state, ctx.rules, fight);
  const delta = strength.attacker.total - strength.defender.total;
  const low = outcome(state, ctx.rules, fight, delta, 90, 90);
  const expected = outcome(state, ctx.rules, fight, delta, 100, 100);
  const high = outcome(state, ctx.rules, fight, delta, 110, 110);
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

function resolve(state: GameState, cmd: Attack, ctx: RulesContext<Ruleset>) {
  const fight = inspect(state, ctx, cmd);
  if (!fight.ok) throw new Error(fight.reason);
  const { attacker, defender, melee, bombard } = fight;
  const { rules } = ctx;
  const strength = strengths(state, rules, fight);
  const draw = () =>
    int(
      state.meta.rng.combat,
      number(rules, 'COMBAT_ROLL_MIN', 90),
      number(rules, 'COMBAT_ROLL_MAX', 110),
    );
  const rolls = melee ? [draw(), draw()] : [draw()];
  const result = outcome(
    state,
    rules,
    fight,
    strength.attacker.total - strength.defender.total,
    rolls[0]!,
    rolls[1] ?? 0,
  );
  const scope = {
    tiles: [attacker.tile, defender.tile],
    civs: [attacker.owner, defender.owner],
    global: false,
  };
  function combatant(unit: Unit, side: 'attacker' | 'defender') {
    return {
      kind: 'unit' as const,
      id: unit.id,
      civ: unit.owner,
      tile: unit.tile,
      unitType: unit.type,
      strength: strength[side].total,
      hpBefore: unit.hp,
      ...result[side],
      killed: result[side].hpAfter === 0,
    };
  }
  ctx.emit(
    {
      type: 'CombatResolved',
      kind: melee ? 'melee' : bombard ? 'bombard' : 'ranged',
      attacker: combatant(attacker, 'attacker'),
      defender:
        'type' in defender
          ? combatant(defender, 'defender')
          : {
              kind: 'city',
              id: defender.id,
              civ: defender.owner,
              tile: defender.tile,
              unitType: null,
              strength: strength.defender.total,
              hpBefore: defender.hp,
              ...result.defender,
              killed: false,
            },
      rolls,
      wallsDamage: result.wallsDamage,
    },
    scope,
  );
  attacker.moves = 0;
  attacker.attackedTurn = state.meta.turn;
  attacker.fortifyTurns = 0;
  attacker.attacksThisTurn++;
  if (!('type' in defender)) {
    defender.hp = result.defender.hpAfter;
    defender.wallHp -= result.wallsDamage;
    if (result.wallsDamage || result.defender.damage) defender.lastDamagedTurn = state.meta.turn;
    if (result.wallsDamage > 0 && defender.wallHp === 0)
      ctx.emit({ type: 'WallsDestroyed', city: defender.id }, scope);
    attacker.hp = result.attacker.hpAfter;
    attacker.xp += result.attacker.xp;
    if (attacker.hp === 0) {
      delete state.units[attacker.id];
      ctx.emit(
        {
          type: 'UnitRemoved',
          unit: attacker.id,
          owner: attacker.owner,
          unitType: attacker.type,
          tile: attacker.tile,
          cause: 'killed',
          by: defender.owner,
        },
        scope,
      );
    }
    return;
  }
  for (const [unit, killer, after] of [
    [attacker, defender, result.attacker],
    [defender, attacker, result.defender],
  ] as const) {
    unit.hp = after.hpAfter;
    unit.xp += after.xp;
    if (unit.hp !== 0) continue;
    delete state.units[unit.id];
    const stats = (state.stats[killer.owner] ??= {});
    const cls = unitClass(rules, killer);
    const keys = ['combat.kills_total'];
    if (state.civs[unit.owner]?.kind === 'barbarian') keys.push('combat.kills_barbarian');
    if (cls === 'uclass.melee') keys.push('combat.kills_by_melee');
    if (cls === 'uclass.heavy_cavalry') keys.push('combat.kills_by_heavy_cavalry');
    if (cls === 'uclass.anti_cavalry' && cavalry(unitClass(rules, unit)))
      keys.push('combat.kills_of_cavalry_by_anti_cavalry');
    for (const key of keys) stats[key] = (stats[key] ?? 0) + 1;
    ctx.emit(
      {
        type: 'UnitRemoved',
        unit: unit.id,
        owner: unit.owner,
        unitType: unit.type,
        tile: unit.tile,
        cause: 'killed',
        by: killer.owner,
      },
      scope,
    );
  }
  if (
    melee &&
    defender.hp === 0 &&
    !Object.values(state.units).some(
      (unit) => unit.tile === defender.tile && unit.owner !== attacker.owner,
    ) &&
    !(state.world.villages.includes(defender.tile) && state.world.villageOffers[attacker.owner])
  ) {
    attacker.tile = defender.tile;
    attacker.movedTurn = state.meta.turn;
    ctx.emit(
      {
        type: 'UnitMoved',
        unit: attacker.id,
        owner: attacker.owner,
        path: [defender.tile],
        embarked: false,
        cause: 'advance',
      },
      scope,
    );
  }
}

export function attack<T extends Attack['type']>(
  type: T,
): CommandHandler<Extract<Attack, { type: T }>, Ruleset> {
  return {
    validate(state, cmd, ctx) {
      const fight = inspect(state, ctx, cmd);
      return fight.ok ? { ok: true } : fight;
    },
    apply: resolve,
    legal(state, civ, ctx) {
      const targets = [
        ...new Set(
          [...Object.values(state.units), ...Object.values(state.cities)]
            .filter((u) => u.owner !== civ)
            .map((u) => u.tile),
        ),
      ].sort((a, b) => a - b);
      return Object.values(state.units)
        .filter((u) => u.owner === civ)
        .flatMap((u) =>
          targets.map(
            (target) => ({ type, civ, unit: u.id, target }) as Extract<Attack, { type: T }>,
          ),
        )
        .filter((cmd) => inspect(state, ctx, cmd).ok);
    },
  };
}

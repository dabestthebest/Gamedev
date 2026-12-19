import { roundHalfUp } from '#core/fixed.ts';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, GameState } from '#rules/_generated/registry.ts';
import type { Effect } from '#rules/effects/types.ts';
import type { CommandHandler, RulesContext } from '#rules/engine/types.ts';
import { isPassable, isWater, neighbours, riverBetween } from '#rules/map/selectors.ts';
import { barbarianBorderProtected, isCampGuard } from '#rules/movement/barbarian.ts';
import {
  canAdvanceInto,
  canOccupyEncampment,
  captureCity,
  cityCaptureStep,
  moveUnitTo,
  sackStep,
} from '#rules/movement/move.ts';
import type { City, Unit } from '#rules/state/types.ts';
import { breakdownPart } from '#rules/tiles/selectors.ts';
import { unitSlot } from '#rules/units/placement.ts';
import { XP_THRESHOLDS } from '#rules/units/promotions.ts';
import { isUnsupplied } from '#rules/units/supply.ts';
import { isVisible } from '#rules/visibility/selectors.ts';
import {
  cityMaxHp,
  combatConstant as number,
  encampmentMaxHp,
  hostile,
  standingWalls,
  urbanWalls,
  wallTier,
} from './cityDefense.ts';
import { cityStrikeBase } from './strike.ts';
import {
  allianceStrength,
  difficultyStrength,
  beliefStrength,
  cityAttackStrength,
  damage,
  defenseBase,
  drawCombat,
  strengthBreakdown,
  terrainDefense,
  localStrength,
  woundPenalty,
  unitDefender,
} from './math.ts';
import { predictStrike } from './strike.ts';
import type { Strike } from './strike.ts';

type Attack = CommandOf<'MeleeAttack'> | CommandOf<'RangedAttack'>;
const unitClass = (rules: Ruleset, unit: Unit) => rules.records[unit.type]?.class;
const cavalry = (value: unknown) =>
  value === 'uclass.light_cavalry' || value === 'uclass.heavy_cavalry';
const rangedClass = (value: unknown) =>
  value === 'uclass.ranged' || value === 'uclass.siege' || value === 'uclass.naval_ranged';
const fail = (reason: string) => ({ ok: false as const, reason, params: {} });

function hasAttackFlag(rules: Ruleset, unit: Unit, flag: 'extraAttack' | 'moveAfterAttack') {
  return unit.promotions.some((id) =>
    (rules.records[id]?.effects as Effect[] | undefined)?.some(
      ({ kind, params, when }) =>
        kind === 'capability.flag' && params.flag === flag && !when.length,
    ),
  );
}

function inspect(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, cmd: Attack) {
  const { rules } = ctx;
  const attacker = state.units[cmd.unit];
  const melee = cmd.type === 'MeleeAttack';
  const slot = attacker && unitSlot(rules, attacker.type);
  if (
    !attacker ||
    attacker.owner !== cmd.civ ||
    isCampGuard(state, attacker) ||
    (slot !== 'military' && slot !== 'ship') ||
    (!melee && attacker.embarked) ||
    melee === rangedClass(unitClass(rules, attacker))
  )
    return fail('ERR_COMBAT_CANNOT_ATTACK');
  const attackLimit = hasAttackFlag(rules, attacker, 'extraAttack')
    ? number(rules, 'ATTACKS_WITH_EXTRA', 2)
    : number(rules, 'ATTACKS_PER_TURN', 1);
  if (attacker.moves <= 0 || attacker.attacksThisTurn >= attackLimit)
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
  const water = isWater(state, cmd.target);
  if (!isPassable(state, cmd.target) || (melee && slot !== 'ship' && water))
    return fail('ERR_COMBAT_INVALID_TARGET');
  const center = tile.city === null ? undefined : state.cities[tile.city];
  const city = center?.tile === cmd.target ? center : undefined;
  const district = state.districts.byTile[cmd.target];
  const encampment =
    district?.type === 'dist.encampment' &&
    district.complete &&
    !district.pillaged &&
    district.hp > 0
      ? district
      : undefined;
  const defender = city ?? encampment ?? unitDefender(state, rules, cmd.target, cmd.civ);
  if (!defender) return fail('ERR_COMBAT_INVALID_TARGET');
  const a = cmd.civ;
  const b = 'owner' in defender ? defender.owner : state.cities[defender.city]?.owner;
  if (b === undefined || b === a) return fail('ERR_COMBAT_INVALID_TARGET');
  if (!hostile(state, a, b)) return fail('ERR_COMBAT_NOT_AT_WAR');
  if (barbarianBorderProtected(state, rules, attacker, tile.owner))
    return fail('ERR_MOVEMENT_BORDERS');
  const baseA = data[melee ? 'cs' : bombard ? 'bombard' : 'rs'];
  const baseB =
    'id' in defender && 'type' in defender
      ? defenseBase(state, rules, defender)
      : knownMeleeStrength(state, rules, b);
  if (typeof baseA !== 'number' || typeof baseB !== 'number' || baseA <= 0 || baseB <= 0)
    return fail('ERR_COMBAT_CANNOT_ATTACK');
  return { ok: true as const, attacker, defender, defenderOwner: b, baseA, baseB, melee, bombard };
}

const meleeClass = (cls: unknown) => cls === 'uclass.melee' || cls === 'uclass.anti_cavalry';

function knownMeleeStrength(state: Readonly<GameState>, rules: Ruleset, owner: number) {
  const known = state.tech.civs[owner]?.known ?? [];
  return Math.max(
    0,
    ...(rules.order.unit ?? []).map((id) => {
      const row = rules.records[id]!;
      return meleeClass(row.class) &&
        (row.civ == null || row.civ === state.civs[owner]?.civType) &&
        (row.tech == null || known.some((tech) => tech === row.tech)) &&
        typeof row.cs === 'number'
        ? row.cs
        : 0;
    }),
  );
}

function cityStrengthParts(
  state: Readonly<GameState>,
  rules: Ruleset,
  city: City,
  tile: number,
  base: number,
) {
  const garrison = Object.values(state.units).find(
    ({ owner, tile: at, type, embarked }) =>
      owner === city.owner && at === tile && !embarked && meleeClass(rules.records[type]?.class),
  );
  const specialty = Object.values(state.districts.byTile).filter(
    (site) =>
      site.city === city.id && site.complete && rules.records[site.type]?.specialty === true,
  ).length;
  const palace = state.districts.byTile[city.tile]?.buildings.some(({ id }) => id === 'bld.palace');
  return [
    breakdownPart(
      'BD_COMBAT_BASE',
      Math.max(
        base - number(rules, 'CITY_UNIT_OFFSET', 10),
        tile === city.tile && garrison ? Number(rules.records[garrison.type]?.cs ?? 0) : 0,
      ),
    ),
    breakdownPart('BD_COMBAT_DISTRICTS', specialty * number(rules, 'DISTRICT_CS', 2), 'add'),
    breakdownPart(
      'BD_COMBAT_HILLS',
      state.map.tiles[tile]?.relief === 'hills' ? number(rules, 'HILLS_CITY_CS', 3) : 0,
      'add',
    ),
    breakdownPart('BD_COMBAT_CAPITAL', palace ? number(rules, 'CAPITAL_CS', 3) : 0, 'add'),
  ];
}

export function siegeCityStrength(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: number,
  id: number,
) {
  const city = state.cities[id];
  if (!city || (city.owner !== viewer && !isVisible(ctx, viewer, city.tile))) return null;
  const { rules } = ctx;
  return {
    base: cityStrengthParts(
      state,
      rules,
      city,
      city.tile,
      knownMeleeStrength(state, rules, city.owner),
    ).reduce((sum, part) => sum + part.value, 0),
    wallTier: urbanWalls(state, city.owner) ? 0 : wallTier(state, city),
    strike: cityStrikeBase(state, ctx, city, city.tile).reduce((sum, part) => sum + part.value, 0),
  };
}

type Fight = Extract<ReturnType<typeof inspect>, { ok: true }>;
function strengths(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, fight: Fight) {
  const { rules } = ctx;
  const { attacker, defender, defenderOwner, melee, bombard, baseA, baseB } = fight;
  const acrossRiver =
    melee &&
    unitSlot(rules, attacker.type) === 'military' &&
    !attacker.embarked &&
    riverBetween(state, attacker.tile, defender.tile);
  function describe(unit: Unit, opponent: Fight['defender'], base: number, defending: boolean) {
    const parts = [breakdownPart('BD_COMBAT_BASE', base)];
    const add = (label: string, value: number) => {
      if (value) parts.push(breakdownPart(label, value, 'add'));
    };
    const cls = unitClass(rules, unit);
    if (isUnsupplied(state, ctx, unit))
      add('BD_COMBAT_SHORTAGE', -number(rules, 'SHORTAGE_PENALTY', 10));
    const opposing =
      'id' in opponent && 'type' in opponent ? unitClass(rules, opponent) : undefined;
    if (melee && cls === 'uclass.melee' && opposing === 'uclass.anti_cavalry')
      add('BD_COMBAT_CLASS', number(rules, 'MELEE_VS_ANTICAV_BONUS', 5));
    if (melee && cls === 'uclass.anti_cavalry' && cavalry(opposing))
      add('BD_COMBAT_CLASS', number(rules, 'ANTICAV_VS_CAVALRY_BONUS', 10));
    if (defending) {
      terrainDefense(state, rules, unit, add);
      if (acrossRiver && !unit.embarked)
        add('BD_COMBAT_RIVER', number(rules, 'RIVER_DEFENCE_BONUS', 5));
    }
    if (
      melee &&
      !unit.embarked &&
      'type' in opponent &&
      'id' in opponent &&
      (defending || !acrossRiver)
    ) {
      const around = neighbours(state, opponent.tile);
      const count = Object.values(state.units).filter(
        (ally) =>
          ally.owner === unit.owner &&
          ally.id !== unit.id &&
          !ally.embarked &&
          unitSlot(rules, ally.type) === unitSlot(rules, unit.type) &&
          around.includes(ally.tile),
      ).length;
      add(
        defending ? 'BD_COMBAT_SUPPORT' : 'BD_COMBAT_FLANKING',
        count * number(rules, defending ? 'SUPPORT_BONUS' : 'FLANKING_BONUS', 2),
      );
    }
    const opponentUnit = 'type' in opponent && 'id' in opponent;
    if (!defending && bombard && opponentUnit)
      add('BD_COMBAT_BOMBARD', -number(rules, 'BOMBARD_VS_UNIT_PENALTY', 17));
    if (
      !defending &&
      cls === 'uclass.ranged' &&
      (!opponentUnit || unitSlot(rules, opponent.type) === 'ship')
    )
      add('BD_COMBAT_RANGED_STRUCTURE', -number(rules, 'RANGED_VS_STRUCTURE_PENALTY', 17));
    if (!defending && acrossRiver && !opponentUnit)
      add('BD_COMBAT_RIVER', -number(rules, 'RIVER_DEFENCE_BONUS', 5));
    if (!defending && unit.embarked)
      add('BD_COMBAT_AMPHIBIOUS', -number(rules, 'AMPHIBIOUS_PENALTY', 10));
    parts.push(...localStrength(state, ctx, unit));
    if (!defending)
      for (const { effect, source } of ctx.providedEffects?.(state, ctx, {
        kind: 'unit',
        unit: unit.id,
      }) ?? [])
        if (
          source.kind === 'civAbility' &&
          effect.kind === 'combat.strength' &&
          typeof effect.params.amount === 'number' &&
          effect.when.every(({ kind, params }) => kind === 'combat.role' && params.is === 'attack')
        )
          parts.push(breakdownPart(source.id, effect.params.amount, 'add', source));
    parts.push(...beliefStrength(state, ctx, unit, opponent.tile, defending ? 'defend' : 'attack'));
    parts.push(
      ...allianceStrength(state, ctx, unit.owner, defending ? attacker.owner : defenderOwner),
    );
    parts.push(
      ...difficultyStrength(state, ctx, unit.owner, defending ? attacker.owner : defenderOwner),
    );
    if (!defending && 'wallHp' in opponent) parts.push(...cityAttackStrength(state, ctx, unit));
    add('BD_COMBAT_WOUNDS', -woundPenalty(rules, unit.hp, number(rules, 'UNIT_MAX_HP', 100)));
    return strengthBreakdown(parts);
  }
  if (!('type' in defender && 'id' in defender)) {
    const city = 'wallHp' in defender ? defender : state.cities[defender.city]!;
    const [base, ...sites] = cityStrengthParts(state, rules, city, defender.tile, baseB);
    const wallBonus =
      standingWalls(city) && !urbanWalls(state, city.owner)
        ? wallTier(state, city) * number(rules, 'WALL_CS_PER_TIER', 3)
        : 0;
    const parts = [
      base!,
      breakdownPart('BD_COMBAT_WALLS', wallBonus, 'add'),
      ...sites,
      ...difficultyStrength(state, ctx, defenderOwner, attacker.owner),
      breakdownPart(
        'BD_COMBAT_WOUNDS',
        -woundPenalty(
          rules,
          defender.hp,
          'wallHp' in defender ? cityMaxHp(rules) : encampmentMaxHp(rules),
        ),
        'add',
      ),
    ];
    parts.push(...allianceStrength(state, ctx, defenderOwner, attacker.owner));
    return {
      attacker: describe(attacker, defender, baseA, false),
      defender: strengthBreakdown(parts),
    };
  }
  return {
    attacker: describe(attacker, defender, baseA, false),
    defender: describe(defender, attacker, baseB, true),
  };
}

function outcome(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  fight: Fight,
  delta: number,
  hit: number,
  retaliation: number,
) {
  const { rules } = ctx;
  const { attacker, defender, melee, bombard, baseA, baseB } = fight;
  const attackerXp =
    attacker.xpBonusPct +
    (ctx.providedEffects?.(state, ctx, { kind: 'unit', unit: attacker.id }) ?? []).reduce(
      (sum, { effect }) =>
        effect.kind === 'xp.pct' &&
        typeof effect.params.pct === 'number' &&
        effect.when.every(({ kind, params }) => kind === 'combat.role' && params.is === 'attack')
          ? sum + effect.params.pct
          : sum,
      0,
    );
  const cls = unitClass(rules, attacker);
  const standing = 'wallHp' in defender && standingWalls(defender);
  const ancient =
    'wallHp' in defender && !urbanWalls(state, defender.owner) && wallTier(state, defender) === 1;
  const rate = bombard
    ? 100
    : cls === 'uclass.ranged' || cls === 'uclass.naval_ranged'
      ? 50
      : (cls === 'uclass.melee' || cls === 'uclass.anti_cavalry') && ancient
        ? 50
        : 15;
  const wallsDamage = standing
    ? Math.min(
        defender.wallHp,
        Math.max(1, roundHalfUp(damage(rules, Infinity, delta, hit) * rate, 100)),
      )
    : 0;
  const defenderHp = standing ? defender.hp : defender.hp - damage(rules, defender.hp, delta, hit);
  const attackerHp = melee
    ? Math.max(
        defenderHp === 0 ? 1 : 0,
        attacker.hp - damage(rules, attacker.hp, -delta, retaliation),
      )
    : attacker.hp;
  function xp(
    unit: Unit,
    opponent: Unit,
    hp: number,
    opposingHp: number,
    own: number,
    other: number,
    attacking: boolean,
  ) {
    if (!hp || state.civs[unit.owner]?.kind === 'barbarian') return 0;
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
    const gained = Math.floor((base * (100 + (attacking ? attackerXp : unit.xpBonusPct))) / 100);
    const capped =
      state.civs[opponent.owner]?.kind === 'barbarian' && unit.xp >= XP_THRESHOLDS[0]
        ? Math.min(gained, number(rules, 'XP_BARBARIAN_AFTER_LEVEL_2', 1))
        : gained;
    return Math.min(number(rules, 'XP_MAX', 100) - unit.xp, capped);
  }
  return {
    wallsDamage,
    attacker: {
      hpAfter: attackerHp,
      damage: attacker.hp - attackerHp,
      xp:
        'type' in defender && 'id' in defender
          ? xp(attacker, defender, attackerHp, defenderHp, baseA, baseB, true)
          : attackerHp > 0 && !['cityState', 'barbarian'].includes(state.civs[attacker.owner]!.kind)
            ? Math.min(
                number(rules, 'XP_MAX', 100) - attacker.xp,
                Math.floor(
                  (number(
                    rules,
                    defenderHp === 0 ? 'XP_CITY_ZERO' : 'XP_ATTACK_CITY',
                    defenderHp === 0 ? 10 : 3,
                  ) *
                    (100 + attackerXp)) /
                    100,
                ),
              )
            : 0,
    },
    defender: {
      hpAfter: defenderHp,
      damage: defender.hp - defenderHp,
      xp:
        'type' in defender && 'id' in defender
          ? xp(defender, attacker, defenderHp, attackerHp, baseB, baseA, false)
          : 0,
    },
  };
}

export function predict(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  cmd: Attack | Strike,
  from?: Unit,
) {
  if (cmd.type === 'CityStrike' || cmd.type === 'EncampmentStrike')
    return predictStrike(state, ctx, cmd);
  const position =
    from && cmd.unit === from.id ? { ...state, units: { ...state.units, [from.id]: from } } : state;
  const inspected = inspect(position, ctx, cmd);
  if (!inspected.ok) return null;
  const fight = { ...inspected, attacker: state.units[cmd.unit]! };
  if ('wallHp' in fight.defender && fight.defender.hp === 0) return null;
  const strength = strengths(state, ctx, fight);
  const delta = strength.attacker.total - strength.defender.total;
  const low = outcome(state, ctx, fight, delta, 90, 90);
  const expected = outcome(state, ctx, fight, delta, 100, 100);
  const high = outcome(state, ctx, fight, delta, 110, 110);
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
  const unit = state.units[cmd.unit]!;
  const capture = cmd.type === 'MeleeAttack' ? cityCaptureStep(state, ctx, unit, cmd.target) : null;
  if (capture?.ok) {
    captureCity(state, ctx, unit, state.cities[capture.city]!, unit.moves - capture.left, 'order');
    return;
  }
  const sack = cmd.type === 'MeleeAttack' ? sackStep(state, ctx, unit, cmd.target) : null;
  if (sack !== null) {
    ctx.emit(
      { type: 'SackTriggered', city: sack, unit: unit.id },
      {
        tiles: [unit.tile, cmd.target],
        civs: [unit.owner, state.cities[sack]!.owner],
        global: false,
      },
    );
    return;
  }
  const fight = inspect(state, ctx, cmd);
  if (!fight.ok) throw new Error(fight.reason);
  const { attacker, defender, defenderOwner, melee, bombard } = fight;
  const { rules } = ctx;
  const before = { ...attacker };
  const strength = strengths(state, ctx, fight);
  const draw = () => drawCombat(state, rules);
  const rolls = melee ? [draw(), draw()] : [draw()];
  const result = outcome(
    state,
    ctx,
    fight,
    strength.attacker.total - strength.defender.total,
    rolls[0]!,
    rolls[1] ?? 0,
  );
  const scope = {
    tiles: [attacker.tile, defender.tile],
    civs: [attacker.owner, defenderOwner],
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
  const mayAdvance = (tile: number) =>
    !(state.world.villages.includes(tile) && state.world.villageOffers[attacker.owner]);
  ctx.emit(
    {
      type: 'CombatResolved',
      kind: melee ? 'melee' : bombard ? 'bombard' : 'ranged',
      attacker: combatant(attacker, 'attacker'),
      defender:
        'type' in defender && 'id' in defender
          ? combatant(defender, 'defender')
          : {
              kind: 'wallHp' in defender ? 'city' : 'district',
              id: 'wallHp' in defender ? defender.id : defender.tile,
              civ: defenderOwner,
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
  const moveAfterAttack =
    unitClass(rules, attacker) === 'uclass.light_cavalry' ||
    hasAttackFlag(rules, attacker, 'moveAfterAttack');
  attacker.moves = moveAfterAttack
    ? Math.max(0, attacker.moves - number(rules, 'ATTACK_COST_MOVE_AFTER', 4))
    : 0;
  attacker.attackedTurn = state.meta.turn;
  attacker.fortifyTurns = 0;
  attacker.attacksThisTurn++;
  if (!('type' in defender && 'id' in defender)) {
    defender.hp = result.defender.hpAfter;
    if ('wallHp' in defender) {
      defender.wallHp -= result.wallsDamage;
      if (result.wallsDamage || result.defender.damage) defender.lastDamagedTurn = state.meta.turn;
      if (result.wallsDamage > 0 && defender.wallHp === 0)
        ctx.emit({ type: 'WallsDestroyed', city: defender.id }, scope);
    }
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
          by: defenderOwner,
        },
        scope,
      );
    } else if ('wallHp' in defender && defender.hp === 0 && melee) {
      if (sackStep(state, ctx, before, defender.tile) !== null)
        ctx.emit({ type: 'SackTriggered', city: defender.id, unit: attacker.id }, scope);
      else if (cityCaptureStep(state, ctx, before, defender.tile)?.ok)
        captureCity(state, ctx, attacker, defender, 0, 'advance');
    } else if (
      !('wallHp' in defender) &&
      melee &&
      mayAdvance(defender.tile) &&
      canAdvanceInto(state, rules, attacker, defender.tile) &&
      canOccupyEncampment(state, rules, attacker, defender.tile)
    ) {
      moveUnitTo(state, ctx, attacker, defender.tile, 0, 'advance');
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
  const encampment = state.districts.byTile[defender.tile];
  const foreignEncampment =
    encampment?.type === 'dist.encampment' &&
    state.cities[encampment.city]?.owner !== attacker.owner;
  if (
    melee &&
    defender.hp === 0 &&
    (unitSlot(rules, attacker.type) !== 'ship' || isWater(state, defender.tile)) &&
    canAdvanceInto(state, rules, attacker, defender.tile) &&
    mayAdvance(defender.tile) &&
    (!foreignEncampment || canOccupyEncampment(state, rules, attacker, defender.tile))
  ) {
    moveUnitTo(state, ctx, attacker, defender.tile, 0, 'advance');
  }
}

export function attack<T extends Attack['type']>(
  type: T,
): CommandHandler<Extract<Attack, { type: T }>, Ruleset> {
  function validate(state: Readonly<GameState>, cmd: Attack, ctx: RulesContext<Ruleset>) {
    if (cmd.type === 'MeleeAttack') {
      const capture = cityCaptureStep(state, ctx, state.units[cmd.unit]!, cmd.target);
      if (capture) return capture.ok ? { ok: true as const } : capture;
    }
    if (
      cmd.type === 'MeleeAttack' &&
      sackStep(state, ctx, state.units[cmd.unit]!, cmd.target) !== null
    )
      return { ok: true as const };
    const fight = inspect(state, ctx, cmd);
    if (!fight.ok) return fight;
    if ('wallHp' in fight.defender && fight.defender.hp === 0)
      return fail('ERR_COMBAT_INVALID_TARGET');
    return { ok: true as const };
  }
  return {
    validate,
    apply: resolve,
    legal(state, civ, ctx) {
      const targets = [
        ...new Set(
          [...Object.values(state.units), ...Object.values(state.cities)]
            .filter((u) => u.owner !== civ)
            .map((u) => u.tile)
            .concat(
              Object.values(state.districts.byTile)
                .filter((district) => district.type === 'dist.encampment' && district.hp > 0)
                .map(({ tile }) => tile),
            ),
        ),
      ].sort((a, b) => a - b);
      return Object.values(state.units)
        .filter((u) => u.owner === civ)
        .flatMap((u) =>
          targets.map(
            (target) => ({ type, civ, unit: u.id, target }) as Extract<Attack, { type: T }>,
          ),
        )
        .filter((cmd) => validate(state, cmd, ctx).ok);
    },
  };
}

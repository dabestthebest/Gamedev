import { roundHalfUp } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { combatDamage, woundPenalty } from '#rules/api.ts';

export interface SiegeUnit {
  id: number;
  type: string;
  hp: number;
}

export interface SiegeTarget {
  base: number;
  strike: number;
  hp: number;
  wallHp: number;
  wallTier: number;
  waterNeighbours: number;
}

export function simulateSiege(
  rules: Ruleset,
  target: SiegeTarget,
  assigned: readonly SiegeUnit[],
  visibleDefenders: readonly SiegeUnit[],
) {
  const tuning = rules.constants.AIOPERATIONS!;
  const unitConstant = (key: string, canonical: number) => rules.constants.UNIT?.[key] ?? canonical;
  const maxCityHp = unitConstant('CITY_MAX_HP', 200);
  const maxUnitHp = unitConstant('UNIT_MAX_HP', 100);
  const order = (a: SiegeUnit, b: SiegeUnit) => a.id - b.id;
  const army = [...assigned].sort(order).map((unit) => ({ ...unit, retreat: 0 }));
  const defenders = [...visibleDefenders].sort(order);
  const row = (unit: SiegeUnit) => rules.records[unit.type]!;
  const siege = (unit: SiegeUnit) => row(unit).class === 'uclass.siege';
  const line = (unit: SiegeUnit) =>
    row(unit).class === 'uclass.melee' || row(unit).class === 'uclass.anti_cavalry';
  const naval = (unit: SiegeUnit) => row(unit).domain === 'naval';
  const coastal = target.waterNeighbours > 0;
  const melee = (unit: SiegeUnit) =>
    line(unit) ||
    ['uclass.light_cavalry', 'uclass.heavy_cavalry', 'uclass.recon'].includes(
      String(row(unit).class),
    ) ||
    (coastal && row(unit).class === 'uclass.naval_melee');
  const unitCs = (unit: SiegeUnit, base = Number(row(unit).cs)) =>
    base - woundPenalty(rules, unit.hp, maxUnitHp);
  const active = (unit: (typeof army)[number]) => unit.hp > 0 && unit.retreat === 0;
  const hasSiege = army.some(siege);
  let { hp, wallHp } = target;
  const history: {
    hp: number;
    wallHp: number;
    units: { id: number; hp: number; retreat: number }[];
  }[] = [];
  const record = () =>
    history.push({
      hp,
      wallHp,
      units: army.map(({ id, hp, retreat }) => ({ id, hp, retreat })),
    });
  const finish = (captureTurn: number | null) => ({
    captureTurn,
    losses: army.filter(({ hp }) => hp <= 0).length,
    wallHp,
    history,
  });
  const cityCs = () =>
    target.base +
    (wallHp > 0 ? target.wallTier * unitConstant('WALL_CS_PER_TIER', 3) : 0) -
    woundPenalty(rules, hp, maxCityHp);
  const hit = (margin: number, rate: number) => {
    const amount = combatDamage(rules, maxCityHp, margin, 100);
    if (wallHp > 0) wallHp = Math.max(0, wallHp - Math.max(1, roundHalfUp(amount * rate, 100)));
    else hp = Math.max(0, hp - amount);
  };
  const weakest = () =>
    army
      .filter(active)
      .reduce<(typeof army)[number] | undefined>(
        (weak, unit) => (!weak || unit.hp < weak.hp ? unit : weak),
        undefined,
      );
  const capture = (turn: number) => {
    record();
    return finish(turn);
  };
  for (let turn = 1; turn <= tuning.SIEGE_PREDICT_TURNS!; turn++) {
    let bombarded = false;
    for (const unit of army)
      if (active(unit) && siege(unit)) {
        hit(unitCs(unit, Number(row(unit).bombard)) - cityCs(), tuning.WALL_RATE_SIEGE!);
        bombarded = true;
      }
    for (const unit of army)
      if (active(unit) && typeof row(unit).rs === 'number') {
        const penalty = naval(unit) ? 0 : unitConstant('RANGED_VS_STRUCTURE_PENALTY', 17);
        hit(unitCs(unit, Number(row(unit).rs)) - penalty - cityCs(), tuning.WALL_RATE_RANGED!);
      }
    if (hp === 0 && army.some((unit) => active(unit) && melee(unit))) return capture(turn);
    for (const unit of army) {
      if (
        !active(unit) ||
        !melee(unit) ||
        (wallHp > 0 && (target.wallTier !== 1 || !line(unit) || (!bombarded && hasSiege)))
      )
        continue;
      const margin = unitCs(unit) - cityCs();
      const retaliation = combatDamage(rules, unit.hp, -margin, 100);
      if (retaliation >= unit.hp - tuning.SIM_MELEE_SAFETY!) continue;
      hit(margin, tuning.WALL_RATE_MELEE_ANCIENT!);
      unit.hp -= retaliation;
      if (hp === 0) return capture(turn);
    }
    const strikeTarget = wallHp > 0 ? weakest() : undefined;
    if (strikeTarget) {
      const bonus = siege(strikeTarget) ? unitConstant('SIEGE_VS_STRIKE_BONUS', 10) : 0;
      strikeTarget.hp -= combatDamage(
        rules,
        strikeTarget.hp,
        target.strike - unitCs(strikeTarget) - bonus,
        100,
      );
    }
    for (const defender of defenders) {
      const unit = weakest();
      if (!unit) break;
      if (defender.hp <= 0) continue;
      const base = siege(defender)
        ? Number(row(defender).bombard) - unitConstant('BOMBARD_VS_UNIT_PENALTY', 17)
        : Number(row(defender).rs ?? row(defender).cs);
      unit.hp -= combatDamage(rules, unit.hp, unitCs(defender, base) - unitCs(unit), 100);
    }
    for (const unit of army) {
      if (unit.hp <= 0) continue;
      if (unit.retreat > 0) {
        unit.retreat--;
        unit.hp = Math.min(maxUnitHp, unit.hp + unitConstant('HEAL_OTHER', 10));
      } else if (unit.hp < tuning.SIM_RETREAT_HP!) unit.retreat = tuning.SIM_RETREAT_TURNS!;
    }
    const besieged =
      army.filter((unit) => active(unit) && melee(unit)).length >= tuning.SIM_BESIEGE_UNITS! &&
      army.filter((unit) => active(unit) && naval(unit)).length >=
        Math.ceil(target.waterNeighbours / 3);
    if (!besieged) hp = Math.min(maxCityHp, hp + unitConstant('CITY_HEAL', 20));
    record();
    if (army.every((unit) => unit.hp <= 0)) break;
  }
  return finish(null);
}

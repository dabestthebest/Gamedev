import type { Ruleset } from '#data/ruleset.ts';
import {
  amenities,
  amenitySurplus,
  cityYields,
  eraTurnNotices,
  goldBalance,
  housingMultiplier,
  isMet,
  resourceVisible,
  runningDeals,
  supplyStatus,
} from '#rules/api.ts';
import type { createContext, GameState } from '#rules/api.ts';
import { strings } from './strings.ts';

type Warning = { id: string; subject: string; important: boolean; text: string };

export function advisorWarnings(
  state: Readonly<GameState>,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  human: number,
  turnStart: boolean,
) {
  const warnings: Warning[] = [];
  function add(
    id: string,
    subject: string,
    important: boolean,
    params: Record<string, string | number> = {},
    key?: string,
  ) {
    const name = id.replace(/[A-Z]/g, (letter) => '_' + letter).toUpperCase();
    const text = strings[key ?? 'ADVISOR_' + name];
    if (text)
      warnings.push({
        id,
        subject,
        important,
        text: text.replace(/\{(\w+)\}/g, (token, parameter: string) =>
          params[parameter] === undefined ? token : String(params[parameter]),
        ),
      });
  }
  const seat = state.civs[human];
  if (!seat?.alive || !seat.isHuman) return warnings;
  const cities = Object.values(state.cities).filter(({ owner }) => owner === human);
  for (const city of cities) {
    const subject = 'city:' + city.id;
    const food = cityYields(state, ctx, city).food.total;
    if (food < 0 && city.food + food < 0) add('starvesNextTurn', subject, true);
    if (housingMultiplier(state, ctx, city) === 0) add('housingStopped', subject, false);
    if (amenitySurplus(state, ctx, city) < 0) add('amenitiesLow', subject, false);
    if (amenities(state, ctx, city).unrest) add('unrest', subject, true);
    const row = state.loyalty.cities[city.id];
    if (row) {
      const loy = ctx.rules.constants.LOY!;
      if (
        ['LOYAL', 'WAVERING', 'DISLOYAL'].some((level) => {
          const minimum = loy['LOYALTY_LEVEL_' + level + '_MIN']!;
          return row.value < minimum && row.value - row.lastDelta >= minimum;
        })
      )
        add('loyaltyWavering', subject, true);
    }
  }
  if (seat.gold + goldBalance(state, ctx, human).total < 0) {
    add('goldNegative', '', true);
    if (seat.deficitTurns >= 1)
      add('deficitDisband', '', true, {
        turns: Math.max(
          1,
          (ctx.rules.constants.CITY?.DEFICIT_DISBAND_TURNS ?? 3) - seat.deficitTurns,
        ),
      });
  }
  const payments = runningDeals(state)
    .flatMap(({ items }) => items)
    .reduce(
      (sum, { from, item }) =>
        sum + (from === human && item.kind === 'goldPerTurn' ? item.amount : 0),
      0,
    );
  if (payments > seat.gold) add('dealGoldShort', '', true);
  if (
    cities.some(({ worked }) =>
      worked.some((index) => {
        const tile = state.map.tiles[index];
        return (
          tile?.resource &&
          !tile.improvement &&
          resourceVisible(state, ctx.rules, tile.resource, human)
        );
      }),
    )
  ) {
    for (const unit of Object.values(state.units))
      if (unit.owner === human && unit.type === 'unit.builder' && unit.charges > 0 && !unit.order)
        add('builderIdle', 'unit:' + unit.id, false);
  }
  for (const { resource } of supplyStatus(state, ctx, human).shortages)
    add('strategicShortage', resource, true);
  const ui = ctx.rules.constants.UI;
  const known = (civ: number) => state.tech.civs[civ]?.known.length ?? 0;
  if (state.meta.turn >= (ui?.ADVISOR_TECH_BEHIND_FROM_TURN ?? 60)) {
    for (const { id, kind, alive } of state.civs)
      if (
        id !== human &&
        alive &&
        kind === 'major' &&
        isMet(state, human, id) &&
        known(id) - known(human) >= (ui?.ADVISOR_TECH_BEHIND_COUNT ?? 3)
      )
        add('techBehind', 'civ:' + id, false);
  }
  if (turnStart) {
    for (const notice of eraTurnNotices(state, ctx, human))
      if (notice.kind === 'eraNearThreshold') add(notice.kind, '', true, notice, notice.key);
  }
  return warnings;
}

export type AdvisorWarning = ReturnType<typeof advisorWarnings>[number];

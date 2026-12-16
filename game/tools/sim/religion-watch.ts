import { baseDistrictType } from '#rules/api.ts';
import type { createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';

export function religionWatch(ctx: ReturnType<typeof createContext<Ruleset>>) {
  const faithIncome: { civ: number; turn: 25 | 60 | 120; income: number; holySite: boolean }[] = [];
  const religiousPurchases = {
    unitReligious: { total: 0, atFloor: 0 },
    inquisition: { total: 0, atFloor: 0 },
  };
  ctx.observeFaithIncome = (state, civ, income) => {
    const { turn } = state.meta;
    if (turn !== 25 && turn !== 60 && turn !== 120) return;
    const holySite = Object.values(state.districts.byTile).some(
      ({ city, type, complete }) =>
        complete &&
        state.cities[city]?.owner === civ &&
        baseDistrictType(ctx.rules, type) === 'dist.holy_site',
    );
    faithIncome.push({ civ, turn, income, holySite });
  };
  ctx.observeReligiousPurchase = (kind, atFloor) => {
    religiousPurchases[kind].total++;
    if (atFloor) religiousPurchases[kind].atFloor++;
  };
  return { faithIncome, religiousPurchases };
}

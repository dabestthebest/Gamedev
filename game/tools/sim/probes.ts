import { round5T10, roundHalfUp } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { cityYields, districtEra } from '#rules/api.ts';
import type { GameEvent, GameState, createContext } from '#rules/api.ts';
import { quartiles } from './statistics.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type Probe = { id: string; scheduled: number; cost: number; era?: string; item?: string };
const units = [
  'unit.swordsman',
  'unit.man_at_arms',
  'unit.musketman',
  'unit.line_infantry',
  'unit.infantry',
];

export function buildProbes(rules: Ruleset) {
  const delay = rules.constants.BALANCE!.PROBE_MAX_DELAY_TURNS!;
  const district =
    rules.constants.DIST?.DIST_BASE_COST ?? Number(rules.records['dist.campus']!.baseCost);
  const pending: Probe[] = [
    { id: 'P1', scheduled: 1, cost: rules.records['unit.warrior']!.cost as number },
  ];
  const values: (Probe & { turn: number; nominalTurns: number })[] = [];
  let unlocked = false;
  let typicalCities: number[] = [];
  const wonders = (rules.order.won ?? []).map((id) => ({ id, row: rules.records[id]! }));
  return {
    values,
    event(event: GameEvent, state: Readonly<GameState>, civ: number) {
      if (event.type === 'CivEraEntered') {
        const index = Number(rules.records[event.era]?.eraIndex);
        const item = units[index - 1];
        if (item)
          pending.push({
            id: 'P2',
            scheduled: event.turn,
            item,
            era: event.era,
            cost: rules.records[item]!.cost as number,
          });
      }
      if (event.type !== 'TechResearched') return;
      if (
        !unlocked &&
        ['tech.astrology', 'tech.writing', 'tech.bronze_working'].includes(event.tech)
      ) {
        unlocked = true;
        const era = districtEra(state, rules, civ);
        const step = rules.constants.DIST?.DIST_ERA_STEP_PCT ?? 60;
        pending.push({
          id: 'P3a',
          scheduled: event.turn,
          cost: round5T10(Math.floor((district * (100 + step * era)) / 100)),
        });
      }
      for (const { id, row } of wonders)
        if (row.tech === event.tech)
          pending.push({
            id: 'P4',
            scheduled: event.turn,
            era: String(row.era),
            item: id,
            cost: Number(row.cost),
          });
    },
    sample(state: Readonly<GameState>, ctx: Context, civ: number, turn: number) {
      const capital = state.civs[civ]?.capital;
      if (turn === 50) {
        typicalCities = Object.values(state.cities)
          .filter(
            ({ owner, id, foundedTurn }) => owner === civ && id !== capital && foundedTurn <= 30,
          )
          .map(({ id }) => id);
        if (typicalCities.length) pending.push({ id: 'P3b', scheduled: turn, cost: district });
      }
      for (const probe of [...pending]) {
        if (turn < probe.scheduled) continue;
        const city = capital == null ? undefined : state.cities[capital];
        const prod =
          probe.id === 'P3b'
            ? (quartiles(
                typicalCities.flatMap((id) => {
                  const entry = state.cities[id];
                  return entry?.owner === civ
                    ? [cityYields(state, ctx, entry).production.total]
                    : [];
                }),
              ).median ?? 0)
            : city
              ? cityYields(state, ctx, city).production.total
              : 0;
        if (prod <= 0 && turn < probe.scheduled + delay) continue;
        if (prod > 0)
          values.push({
            ...probe,
            turn,
            nominalTurns: roundHalfUp(10 * probe.cost, prod) / 10,
          });
        pending.splice(pending.indexOf(probe), 1);
      }
    },
  };
}

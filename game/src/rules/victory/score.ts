import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { lifetimeEraScore } from '#rules/eras/selectors.ts';
import type { CivId } from '#rules/state/ids.ts';
import { futureTech } from '#rules/tech/selectors.ts';
import { breakdownPart } from '#rules/tiles/selectors.ts';
import { militaryPower } from '#rules/units/selectors.ts';

export function tallies(state: Readonly<GameState>, civ: CivId) {
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  return {
    cities,
    population: cities.reduce((sum, city) => sum + city.population, 0),
    techs: state.tech.civs[civ]?.known.filter((tech) => tech !== futureTech).length ?? 0,
    policies: state.culture.civs[civ]?.policies.length ?? 0,
    wonders: Object.values(state.wonders.built).filter(
      ({ city }) => state.cities[city]?.owner === civ,
    ).length,
    greatPeople: state.greatPeople.recruited[civ] ?? 0,
  };
}

export function score(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const { cities, population, techs, policies, wonders, greatPeople } = tallies(state, civ);
  const values = [
    ['CITIES', 'CITY', cities.length],
    ['CITIZENS', 'CITIZEN', population],
    ['TECHS', 'TECH', techs],
    ['FUTURE_TECHS', 'FUTURE_TECH', state.tech.civs[civ]?.futureTechs ?? 0],
    ['POLICIES', 'POLICY', policies],
    ['WONDERS', 'WONDER', wonders],
    [
      'DISTRICTS',
      'DISTRICT',
      Object.values(state.districts.byTile).filter(
        ({ city, complete, type }) =>
          complete && type !== 'dist.city_center' && state.cities[city]?.owner === civ,
      ).length,
    ],
    ['GREAT_PEOPLE', 'GREAT_PERSON', greatPeople],
    [
      'RELIGION',
      'RELIGION',
      Number(Object.values(state.religion.religions).some(({ founder }) => founder === civ)),
    ],
    [
      'CAPITALS',
      'FOREIGN_CAPITAL',
      state.civs.filter(
        ({ id, originalCapital }) =>
          id !== civ && originalCapital !== null && state.cities[originalCapital]?.owner === civ,
      ).length,
    ],
    ['SPACE', 'SPACE_COMPONENT', Object.keys(state.victory.spaceComponents[civ] ?? {}).length],
    ['ERA', 'ERA_SCORE', lifetimeEraScore(state, civ)],
  ] as const;
  const parts = values.map(([label, constant, count]) =>
    breakdownPart(
      `BD_SCORE_${label}`,
      count * (ctx.rules.constants.VIC?.[`SCORE_PER_${constant}`] ?? 0),
      'add',
    ),
  );
  return { unit: 'int' as const, total: parts.reduce((sum, { value }) => sum + value, 0), parts };
}

type HumanResult = Extract<GameEvent, { type: 'GameEnded' }>['humanResult'];

export function hallOfFameScore(
  rules: Ruleset,
  finalScore: number,
  humanResult: HumanResult,
  turn: number,
  hofPct: number,
) {
  const constants = rules.constants.VIC;
  if (!constants?.RANK_BAND) return null;
  const bonus =
    humanResult === 'victory'
      ? constants.HOF_WIN_BONUS! +
        constants.HOF_WIN_BONUS_PER_TURN! * Math.max(0, constants.HOF_WIN_BONUS_TURN! - turn)
      : 0;
  const hofScore = Math.floor(((finalScore + bonus) * hofPct) / 100);
  return { hofScore, rank: Math.min(7, Math.floor(hofScore / constants.RANK_BAND)) };
}

export function endGameSummary(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  playSeconds: number,
) {
  const human = state.civs.find(({ isHuman }) => isHuman);
  const { victory, history } = state;
  const winner = victory.winner === null ? null : state.civs[victory.winner];
  const humanResult: HumanResult = !human
    ? 'none'
    : victory.retiredTurn !== null
      ? 'retired'
      : !human.alive
        ? 'eliminated'
        : victory.winner === human.id
          ? 'victory'
          : 'defeat';
  const turn = victory.turn ?? victory.retiredTurn ?? human?.eliminatedTurn ?? state.meta.turn;
  const finalScore = human ? score(state, ctx, human.id) : null;
  const { difficulty, mapSize, mapType, seed } = state.meta.setup;
  const hofPct = ctx.rules.records[difficulty]?.hofPct;
  const hof = finalScore
    ? hallOfFameScore(
        ctx.rules,
        finalScore.total,
        humanResult,
        turn,
        typeof hofPct === 'number' ? hofPct : 100,
      )
    : null;
  const cumulative = state.civs.map(() => 0);
  let next = 0;
  return {
    humanResult,
    victoryType: victory.type,
    winner: winner ? { civ: winner.id, civType: winner.civType, leader: winner.leader } : null,
    turn,
    difficulty,
    mapSize,
    mapType,
    seed,
    playSeconds,
    finalScore,
    hofScore: hof?.hofScore ?? null,
    rank: hof?.rank ?? null,
    graphs: {
      turns: history.turns.map((entry) => entry.turn),
      stats: history.turns.map((entry) => entry.stats),
      eraScore: history.turns.map((entry) => {
        while (next < history.moments.length && history.moments[next]!.turn <= entry.turn) {
          const moment = history.moments[next++]!;
          cumulative[moment.civ] = (cumulative[moment.civ] ?? 0) + moment.score;
        }
        return [...cumulative];
      }),
    },
    replay: { lastTurn: history.turns.at(-1)?.turn ?? 0, markers: history.markers },
    timeline: [...history.moments, ...history.markers].sort((a, b) => a.turn - b.turn),
    finalTable: state.civs
      .filter(({ kind }) => kind === 'major')
      .map(({ id, alive, eliminatedTurn }) => {
        const { cities, population, techs, policies, wonders, greatPeople } = tallies(state, id);
        return {
          civ: id,
          result: winner?.id === id ? 'winner' : alive ? 'living' : 'eliminated',
          eliminatedTurn,
          score: history.turns.findLast(({ stats }) => stats[id]?.length)?.stats[id]?.[0] ?? 0,
          cities: alive ? cities.length : 0,
          population: alive ? population : 0,
          techs,
          policies,
          wonders: alive ? wonders : 0,
          greatPeople,
          militaryPower: alive ? militaryPower(state, ctx.rules, id) : 0,
          lifetimeScience: state.tech.civs[id]?.lifetime ?? 0,
          lifetimeCulture: state.culture.civs[id]?.lifetime ?? 0,
        };
      }),
  };
}

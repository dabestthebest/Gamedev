import { expect, test } from 'vitest';
import { planCityProduction } from '#ai/civicEconomy.ts';
import { productionValue } from '#ai/productionValue.ts';
import { aiView } from '#ai/view.ts';
import { agendaStance, applyCommand, attitude, hashState, wouldAccept } from '#rules/api.ts';
import { newCity } from '#rules/cities/founding.ts';
import { applyAttitudeModifier } from '#rules/diplomacy/attitude.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import type { LeaderId, TechId } from '#rules/state/ids.ts';
import { makeState } from '#tests/support/makeState.ts';
import { agendaShares, agendaWatch } from '#tools/sim/agenda-watch.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const rules = loadRuleset();

test('WP-153-AC1 WP-153-AC2 WP-153-AC6 AI-920 AI-930: authored profiles bound the deterministic production draw', () => {
  const { state, ctx } = makeState(['g.g.'], { rules });
  const view = aiView(state, 1, ctx);
  const draw = () => {
    const scoring = productionValue(state, ctx, 1, 'science', view)!;
    return Array.from({ length: 12 }, () => scoring.pickRank(3));
  };
  for (const [difficulty, values] of [
    ['diff.chieftain', [3, -10, 1, 0, 100]],
    ['diff.prince', [1, 0, 1, 0, 100]],
    ['diff.king', [1, 0, 3, 1, 123]],
    ['diff.emperor', [1, 0, 3, 1, 148]],
  ] as const) {
    state.meta.setup.difficulty = difficulty;
    const row = rules.aiProfiles!.difficulties[difficulty]!;
    expect([
      row.aiTopChoices,
      row.aiWarMotivation,
      row.victoryDenialMax,
      row.aiEnvoyKeep,
      row.ratioHumanDivisorPct,
    ]).toEqual(values);
    const ranks = draw();
    expect(draw()).toEqual(ranks);
    expect([...new Set(ranks)].sort()).toEqual(difficulty === 'diff.chieftain' ? [0, 1, 2] : [0]);
  }
});

test('WP-153-AC2 AI-930: queue a lower-ranked build on Chieftain and the best build on Prince', () => {
  function queue(difficulty: 'diff.chieftain' | 'diff.prince') {
    const { state, ctx, tiles, units } = makeState(['gSgPg.g.'], {
      rules,
      seed: 'choice-3',
      turn: 30,
      units: { S: { owner: 0, type: 'unit.settler' } },
    });
    state.meta.setup.difficulty = difficulty;
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
    const city = state.cities[state.civs[0]!.capital!]!;
    const tile = tiles.P!;
    state.districts.byTile[tile] = {
      ...state.districts.byTile[city.tile]!,
      tile,
      type: 'dist.campus',
      builtAs: 'dist.campus',
      complete: true,
      cost: 540,
      progress: 540,
    };
    state.tech.civs[0] = {
      known: ['tech.writing'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    city.progress['building:bld.library'] = Number(rules.records['bld.library']!.cost) - 10;
    planCityProduction(
      state,
      ctx,
      [city],
      {},
      'science',
      (command) => !!command && applyCommand(state, command, ctx).ok,
      1,
    );
    return city.queue[0];
  }
  expect(queue('diff.prince')).toEqual({ kind: 'building', id: 'bld.library' });
  expect(queue('diff.chieftain')).toEqual({ kind: 'unit', id: 'unit.builder' });
  expect(queue('diff.chieftain')).toEqual({ kind: 'unit', id: 'unit.builder' });
});

function fixture(leader: LeaderId) {
  const { state, ctx } = makeState(['g.g.g.g.g.g.g.g.g.g.g.g.'], {
    rules,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
      { kind: 'cityState', cityStateType: 'cs.kabul' },
    ],
  });
  state.civs[1]!.leader = leader;
  settleContact(state, ctx);
  const pair = addPair(state, '0:1');
  pair.met = 1;
  const city = (id: number, owner: number) => {
    state.cities[id] = newCity(rules, id, owner, id, state.meta.turn);
    state.map.tiles[id]!.owner = owner;
    state.map.tiles[id]!.city = id;
  };
  return { state, ctx, pair, city, stance: () => agendaStance(state, ctx, 1, 0) };
}

test('WP-153-AC4 CIV-940 CIV-950 CIV-960: live Optimus Princeps uses public city counts and excludes human and unmet leaders', () => {
  const { state, pair, city, stance } = fixture('ldr.trajan');
  for (let id = 0; id < 6; id++) city(id, 1);
  for (let id = 6; id < 8; id++) city(id, 0);
  const line = () =>
    attitude(state, rules, 1, 0)?.lines.find(({ key }) => key === 'attitude.agenda');
  const before = hashState(state);
  expect(line()).toEqual({
    key: 'attitude.agenda',
    value: -60,
    shown: -6,
    count: 1,
    reason: 'LDR_TRAJAN_AGENDA_DISLIKED',
    params: { n: 2 },
  });
  expect(hashState(state)).toBe(before);
  city(8, 0);
  expect(line()).toBeUndefined();
  for (let id = 9; id < 12; id++) city(id, 0);
  expect(line()).toMatchObject({ shown: 6, params: { n: 6 } });
  state.civs[0]!.leader = 'ldr.trajan';
  expect(agendaStance(state, { rules }, 0, 1).stance).toBe('neutral');
  pair.met = null;
  expect(stance().stance).toBe('neutral');
});

test('WP-153-AC4 CIV-940 CIV-950: only the autoplayed human seat applies its agenda to attitude and deal decisions', () => {
  const { state, ctx } = fixture('ldr.seondeok');
  state.civs[0]!.leader = 'ldr.seondeok';
  const autoplay = { ...ctx, options: { ...ctx.options, autoplayCiv: 0 } };
  const otherSeat = { ...ctx, options: { ...ctx.options, autoplayCiv: 1 } };
  expect(agendaStance(state, ctx, 0, 1).stance).toBe('neutral');
  expect(agendaStance(state, otherSeat, 0, 1).stance).toBe('neutral');
  expect(agendaStance(state, autoplay, 0, 1)).toMatchObject({
    stance: 'liked',
    reason: 'LDR_SEONDEOK_AGENDA_LIKED',
  });
  expect(attitude(state, rules, 0, 1)?.total).toBe(0);
  expect(attitude(state, rules, 0, 1, autoplay.options)).toMatchObject({
    total: 6,
    lines: [{ key: 'attitude.agenda', shown: 6 }],
  });
  expect(aiView(state, 0, autoplay).strategy().rivals[0]?.attitude).toBe(6);

  applyAttitudeModifier(state, ctx, 0, 1, 'attitude.liberated_city', 100);
  const terms: Parameters<typeof wouldAccept>[4] = {
    kind: 'deal',
    give: [{ kind: 'gold', amount: 100 }],
    take: [{ kind: 'openBorders' }],
  };
  expect(wouldAccept(state, ctx, 1, 0, terms)).toEqual({
    accept: false,
    reason: 'DIP_REJECT_VALUE',
  });
  expect(wouldAccept(state, autoplay, 1, 0, terms)).toEqual({ accept: true, reason: null });
  expect(state.civs[0]!.isHuman).toBe(true);
});

test('WP-153-AC4 CIV-940 CIV-960: Tlatoani counts distinct available luxuries, with dislike first', () => {
  const { state, city, stance } = fixture('ldr.montezuma');
  const resources = ['res.silk', 'res.wine', 'res.spices', 'res.incense'] as const;
  for (const [id, resource] of resources.entries()) {
    city(id, 0);
    state.map.tiles[id]!.resource = resource;
  }
  for (const [id, resource] of [resources[0], resources[0], resources[1]].entries()) {
    city(id + 4, 1);
    state.map.tiles[id + 4]!.resource = resource;
  }
  expect(stance()).toMatchObject({ stance: 'disliked', params: { n: 2 } });
  delete state.cities[3];
  state.map.tiles[3]!.resource = null;
  expect(stance()).toMatchObject({ stance: 'liked', params: { n: 2 } });
});

test('WP-153-AC4 CIV-940 CIV-960: Cheomseongdae observes known technologies but not Future Tech', () => {
  const { state, stance } = fixture('ldr.seondeok');
  const techs = rules.order.tech!.slice(0, 6) as TechId[];
  for (const [civ, known] of [techs.slice(0, 1), techs].entries())
    state.tech.civs[civ] = {
      known,
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  state.tech.civs[0]!.known.push('tech.future_tech');
  expect(stance()).toMatchObject({ stance: 'disliked', params: { n: 5 } });
  state.tech.civs[0]!.known = techs.slice(0, 4);
  expect(stance().stance).toBe('neutral');
  state.tech.civs[0]!.known.push(techs[4]!);
  expect(stance().stance).toBe('liked');
});

test('WP-153-AC4 CIV-940 CIV-960: Delian League checks living suzerains, with dislike first', () => {
  const { state, ctx, city, stance } = fixture('ldr.pericles');
  const watch = agendaWatch(ctx);
  for (const [id, type] of [
    [3, 'cs.geneva'],
    [4, 'cs.kabul'],
  ] as const) {
    city(id, id);
    state.cityStates.states[id] = {
      type,
      city: id,
      envoys: {},
      suzerain: null,
      quests: {},
      firstMet: null,
      questEmptied: {},
      directWars: [],
      envoysAtConquest: {},
      levy: null,
      levyReadyTurn: 0,
    };
  }
  const geneva = state.cityStates.states[3]!;
  const kabul = state.cityStates.states[4]!;
  geneva.suzerain = 0;
  expect(stance().stance).toBe('neutral');
  geneva.envoys[1] = 1;
  expect(stance().stance).toBe('disliked');
  watch.plan(state, 1);
  geneva.envoys[1] = 0;
  kabul.suzerain = 1;
  expect(stance().stance).toBe('liked');
  addPair(state, '1:2').met = 1;
  watch.plan(state, 1);
  kabul.envoys[0] = 1;
  expect(stance().stance).toBe('neutral');
  kabul.envoys[2] = 1;
  watch.plan(state, 1);
  geneva.envoys[1] = 1;
  expect(stance()).toMatchObject({ stance: 'disliked', params: { cs: 'CS_GENEVA_NAME' } });
  state.civs[3]!.alive = false;
  expect(stance().stance).toBe('neutral');
  expect(agendaShares([{ agendaTurns: watch.counts }])).toEqual({
    delianLeague: { eligibleTurns: 2, nonNeutralTurns: 1, sharePct: 50 },
  });
});

test('WP-153-AC4 CIV-940 CIV-960: Workshop of the World checks outgoing rival routes and either bilateral direction', () => {
  const { state, city, stance } = fixture('ldr.victoria');
  city(0, 0);
  city(1, 1);
  city(2, 2);
  city(3, 3);
  const route = (id: number, owner: number, destination: number) => {
    state.trade.routes[id] = {
      id,
      owner,
      origin: owner,
      destination,
      trader: id,
      path: [],
      started: 1,
      lockedUntil: 1,
      pathPos: 0,
      dir: 1,
    };
  };
  route(1, 0, 2);
  route(2, 0, 3);
  expect(stance().stance).toBe('neutral');
  route(3, 0, 2);
  expect(stance().stance).toBe('disliked');
  route(4, 1, 0);
  expect(stance().stance).toBe('liked');
});

test('WP-153-AC4 CIV-940 CIV-960: Ayyubid Dynasty checks a founded religion and the target state religion', () => {
  const { state, city, stance } = fixture('ldr.saladin');
  city(0, 0);
  state.civs[0]!.capital = 0;
  state.religion.cities[0] = {
    majority: null,
    pressure: {},
    followers: {},
    inquisitionReadyTurn: null,
    immuneUntil: null,
  };
  const religion = 'religion.islam';
  state.religion.religions[religion] = {
    id: religion,
    founder: 1,
    holyCity: 1,
    customName: null,
    beliefs: [],
    enhanced: false,
    founded: 1,
  };
  expect(stance().stance).toBe('neutral');
  state.religion.cities[0]!.majority = 'religion.buddhism';
  expect(stance().stance).toBe('disliked');
  state.religion.cities[0]!.majority = religion;
  expect(stance()).toMatchObject({ stance: 'liked', params: { religion: 'RELIGION_ISLAM_NAME' } });
});

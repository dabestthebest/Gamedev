import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import {
  applyCommand,
  createContext,
  createGame,
  difficultyRow,
  hashState,
  predict,
} from '#rules/api.ts';
import { cityYields, growCities } from '#rules/cities/economy.ts';
import { influenceRate } from '#rules/citystates/envoys.ts';
import { religiousPrice } from '#rules/cities/religiousPrice.ts';
import { policyCost } from '#rules/culture/policies.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import { attitude } from '#rules/diplomacy/selectors.ts';
import { aiWarGate } from '#rules/diplomacy/war.ts';
import { projectProduction } from '#rules/districts/projects.ts';
import { barbarianBorderProtected } from '#rules/movement/barbarian.ts';
import { researchCost } from '#rules/tech/selectors.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const rules = loadRuleset();

test('WP-157-AC1 WP-157-AC2 WP-157-AC6 VIC-150 VIC-160 VIC-170: the game selects one authored row and generates its effects', () => {
  const { state, ctx } = makeState(['g.g.'], { rules });
  const classes = [
    'unitLand',
    'unitNaval',
    'unitCivilian',
    'unitReligious',
    'building',
    'district',
    'project',
    'repair',
  ];
  for (const [level, pct, strength] of [
    ['diff.chieftain', -20, 7],
    ['diff.prince', 0, 5],
    ['diff.king', 15, 2],
    ['diff.emperor', 30, 0],
  ] as const) {
    state.meta.setup.difficulty = level;
    const row = difficultyRow(state, ctx);
    expect(row).toBe(ctx.rules.records[level]);
    expect(row.effects).toEqual([
      ...(pct
        ? [
            ...(pct < 0 ? [...classes, 'wonder'] : classes).map((itemClass) => ({
              kind: 'production.pct',
              scope: 'allCities',
              params: { class: itemClass, pct },
              when: [{ kind: 'owner.controller', params: { is: 'ai' } }],
            })),
            ...['science', 'culture', 'faith', 'gold'].map((yieldKind) => ({
              kind: 'yield.pct',
              scope: 'allCities',
              params: { yield: yieldKind, pct },
              when: [{ kind: 'owner.controller', params: { is: 'ai' } }],
            })),
            {
              kind: 'growth.pct',
              scope: 'allCities',
              params: { pct },
              when: [{ kind: 'owner.controller', params: { is: 'ai' } }],
            },
            {
              kind: 'influence.pct',
              scope: 'civ',
              params: { pct },
              when: [{ kind: 'owner.controller', params: { is: 'ai' } }],
            },
          ]
        : []),
      ...(strength
        ? [
            {
              kind: 'combat.strength',
              scope: 'civ',
              params: { amount: strength },
              when: [
                { kind: 'owner.controller', params: { is: 'human' } },
                { kind: 'combat.opponentOwner', params: { is: 'barbarian' } },
              ],
            },
          ]
        : []),
    ]);
    expect(
      ctx
        .providedEffects?.(state, ctx, { kind: 'civ', civ: 0 })
        .filter(({ source }) => source.kind === 'difficulty'),
    ).toEqual(
      row.effects
        .filter(({ scope }) => scope === 'civ')
        .map((effect) => ({
          effect,
          source: { kind: 'difficulty', id: level, civ: 0, city: null },
        })),
    );
  }
});

function cityFixture(human: boolean) {
  const fixture = makeState(['gSdPg.g.'], {
    rules,
    turn: 50,
    tiles: { S: { feature: 'feat.floodplains' } },
    civs: [{ civType: 'civ.rome', human }, { civType: 'civ.korea' }, { kind: 'cityState' }],
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const { state, ctx, units } = fixture;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  return { ...fixture, city: state.cities[state.civs[0]!.capital!]! };
}

test('WP-157-AC1 WP-157-AC2 WP-157-AC6 VIC-160 scenario 13: yields, growth and influence only modify AI majors', () => {
  for (const human of [true, false]) {
    for (const [level, pct] of [
      ['diff.chieftain', -20],
      ['diff.prince', 0],
      ['diff.king', 15],
      ['diff.emperor', 30],
    ] as const) {
      const { city, state, ctx } = cityFixture(human);
      state.cityStates.states[2] = {
        type: 'cs.geneva',
        city: null,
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
      const base = cityYields(state, ctx, city);
      const influence = influenceRate(state, ctx, 0).total;
      state.meta.setup.difficulty = level;
      const modified = cityYields(state, ctx, city);
      const rate = human ? 0 : pct;
      for (const kind of ['science', 'culture', 'faith', 'gold'] as const) {
        expect(modified[kind].total).toBe(
          base[kind].total + Math.floor((base[kind].total * rate) / 100),
        );
        if (rate)
          expect(modified[kind].parts).toContainEqual(
            expect.objectContaining({
              label: 'BD_DIFFICULTY',
              source: expect.objectContaining({ kind: 'difficulty', id: level }),
            }),
          );
      }
      expect(modified.food).toEqual(base.food);
      expect(modified.production).toEqual(base.production);
      expect(influenceRate(state, ctx, 0).total).toBe(
        influence + Math.floor((influence * rate) / 100),
      );
      expect(influenceRate(state, ctx, 2).total).toBe(0);
      expect(
        ctx
          .providedEffects?.(state, ctx, { kind: 'civ', civ: 2 })
          ?.filter(({ source }) => source.kind === 'difficulty'),
      ).toEqual([]);
      expect(base.food.total).toBeGreaterThan(0);
      growCities(state, ctx);
      expect(city.food).toBe(
        Math.floor(
          (base.food.total * (100 + (human ? 0 : difficultyRow(state, ctx).aiGrowthPct))) / 100,
        ),
      );
    }
  }
});

test('WP-157-AC2 VIC-160 DIST-820 scenario 13: building production is modified and wonders only receive penalties', () => {
  for (const [human, level, building, wonder] of [
    [false, 'diff.chieftain', 320, 320],
    [false, 'diff.king', 460, 400],
    [true, 'diff.chieftain', 400, 400],
    [true, 'diff.king', 400, 400],
  ] as const) {
    const { city, state, ctx, tiles } = cityFixture(human);
    state.meta.setup.difficulty = level;
    const tile = tiles.P!;
    Object.assign(state.map.tiles[tile]!, { owner: 0, city: city.id });
    state.tech.civs[0] = {
      known: ['tech.masonry', 'tech.pottery'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    for (const item of [
      { kind: 'building', id: 'bld.granary' },
      { kind: 'wonder', id: 'won.pyramids', tile },
    ] as const) {
      expect(
        applyCommand(
          state,
          { type: 'SetQueue', civ: 0, city: city.id, items: [item], repeat: false },
          ctx,
        ),
      ).toMatchObject({ ok: true });
      processRound(
        state,
        ctx,
        SYSTEMS,
        { production: ROUND_STEPS.production },
        { production: { [city.id]: 400 } },
      );
      if (item.kind === 'building') expect(city.progress['building:bld.granary']).toBe(building);
      else expect(state.wonders.sites[tile]?.progress).toBe(wonder);
    }
  }
});

test('WP-157-AC2 WP-157-AC6 VIC-160 VIC-520 scenario 6: King Goddard Booster completes on AI turn 7 and human turn 8', () => {
  const project = 'proj.launch_booster';
  for (const [human, production, completion] of [
    [false, 780, 7],
    [true, 690, 8],
  ] as const) {
    const { city, state, ctx, tiles } = cityFixture(human);
    state.meta.setup.difficulty = 'diff.king';
    state.greatPeople.claimed['person.robert_goddard'] = { civ: 0, city: city.id, turn: 50 };
    state.tech.civs[0] = {
      known: ['tech.rocketry'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    const tile = tiles.P!;
    Object.assign(state.map.tiles[tile]!, { owner: 0, city: city.id });
    state.districts.byTile[tile] = {
      tile,
      city: city.id,
      type: 'dist.industrial_zone',
      builtAs: 'dist.industrial_zone',
      complete: true,
      pillaged: false,
      progress: 1,
      cost: 1,
      hp: 0,
      strikeTurn: null,
      buildings: [{ id: 'bld.factory', builtAs: 'bld.factory', pillaged: false, turn: 1 }],
    };
    expect(
      applyCommand(
        state,
        {
          type: 'SetQueue',
          civ: 0,
          city: city.id,
          items: [{ kind: 'project', id: project }],
          repeat: false,
        },
        ctx,
      ).ok,
    ).toBe(true);
    expect(city.overflow).toBe(0);
    expect(projectProduction(state, ctx, city, project, 600)).toBe(production);
    for (let turn = 1; turn <= completion; turn++) {
      const events = processRound(
        state,
        ctx,
        SYSTEMS,
        { production: ROUND_STEPS.production },
        {
          production: { [city.id]: projectProduction(state, ctx, city, project, 600) },
        },
      );
      expect(
        events.some((event) => event.type === 'ProjectCompleted' && event.project === project),
      ).toBe(turn === completion);
      if (turn < completion) expect(city.progress[`project:${project}`]).toBe(turn * production);
    }
    expect(state.victory.spaceComponents[0]?.[project]).toBe(city.id);
  }
});

test('WP-157-AC2 WP-157-AC6 VIC-170: unit, city and Encampment strength parts depend on the opposing owner', () => {
  const fixture = makeState(['gSgPgBgH'], {
    rules,
    turn: 50,
    units: {
      S: { owner: 0, type: 'unit.settler' },
      B: { owner: 3, type: 'unit.warrior' },
      H: { owner: 0, type: 'unit.warrior' },
    },
  });
  const s = fixture.state;
  const c = fixture.ctx;
  expect(applyCommand(s, { type: 'FoundCity', civ: 0, unit: fixture.units.S! }, c).ok).toBe(true);
  const center = s.cities[s.civs[0]!.capital!]!;
  s.districts.byTile[center.tile]!.buildings.push({
    id: 'bld.ancient_walls',
    builtAs: 'bld.ancient_walls',
    pillaged: false,
    turn: 1,
  });
  center.wallHp = 75;
  const tile = fixture.tiles.P!;
  s.districts.byTile[tile] = {
    tile,
    city: center.id,
    type: 'dist.encampment',
    builtAs: 'dist.encampment',
    complete: true,
    pillaged: false,
    progress: 1,
    cost: 1,
    hp: 50,
    strikeTurn: null,
    buildings: [],
  };
  const target = fixture.tiles.B!;
  const commands = [
    { type: 'MeleeAttack', civ: 0, unit: fixture.units.H!, target },
    { type: 'CityStrike', civ: 0, city: center.id, target },
    { type: 'EncampmentStrike', civ: 0, district: tile, target },
  ] as const;
  for (const [level, value] of [
    ['diff.chieftain', 7],
    ['diff.prince', 5],
    ['diff.king', 2],
    ['diff.emperor', 0],
  ] as const) {
    s.meta.setup.difficulty = level;
    for (const command of commands) {
      const preview = predict(s, c, command);
      expect(preview).not.toBeNull();
      expect(
        preview?.strength.attacker.parts.filter(({ source }) => source?.kind === 'difficulty'),
      ).toMatchObject(
        value ? [{ label: 'BD_DIFFICULTY_BARBARIANS', value, source: { id: level } }] : [],
      );
      expect(
        preview?.strength.defender.parts.filter(({ source }) => source?.kind === 'difficulty'),
      ).toEqual([]);
    }
  }
});

test('WP-157-AC1 WP-157-AC4 VIC-105 VIC-110 VIC-120: Emperor starts AI military with one pending promotion and is deterministic', () => {
  const run = (human: boolean) =>
    createGame(
      {
        seed: 'spec-1',
        mapSize: 'mapsize.medium',
        mapType: 'maptype.continents',
        difficulty: 'diff.emperor',
        players: [
          { civType: 'civ.korea', human },
          { civType: 'civ.aztec', human: false },
        ],
        cityStateCount: 0,
        barbarians: 'normal',
        villages: true,
        religionLimit: 'standard',
        startQuality: 'balanced',
        victories: { domination: true, science: true, culture: true },
        flags: {},
      },
      createContext(rules),
    ).state;
  for (const human of [true, false]) {
    const state = run(human);
    expect(hashState(state)).toBe(hashState(run(human)));
    for (const owner of [0, 1]) {
      const ai = owner !== 0 || !human;
      const owned = Object.values(state.units).filter((unit) => unit.owner === owner);
      expect(
        owned.map(({ type, xp, promotions, moves, maxMoves }) => [
          type,
          xp,
          promotions,
          moves === maxMoves,
        ]),
      ).toEqual([
        ['unit.settler', 0, [], true],
        ['unit.warrior', ai ? 10 : 0, [], true],
        ['unit.scout', ai ? 10 : 0, [], true],
        ...(ai
          ? [
              ['unit.warrior', 10, [], true],
              ['unit.builder', 0, [], true],
            ]
          : []),
      ]);
    }
  }
});

test('WP-157-AC3 VIC-190 VIC-200 VIC-205 VIC-210: authored boundaries, planner knobs and unchanged prices', () => {
  const { state, ctx, city } = cityFixture(false);
  state.civs[1]!.isHuman = true;
  const pair = addPair(state, '0:1');
  pair.met = 1;
  settleContact(state, ctx);
  state.victory.warnings.push('1:science:tree');
  const barbarian = { owner: state.civs.length - 1, id: 999 } as Parameters<
    typeof barbarianBorderProtected
  >[2];
  const costs = () => [
    researchCost(state, rules, 0, 'tech.pottery'),
    policyCost(state, ctx, 0).total,
    religiousPrice(state, ctx, city, 'unitReligious'),
  ];
  const baseline = costs();
  for (const [level, grace, border, attitudeValue, knobs] of [
    ['diff.chieftain', 50, 20, -100, [3, -10, 1, 0, 100]],
    ['diff.prince', 24, 0, -100, [1, 0, 1, 0, 100]],
    ['diff.king', 16, 0, -200, [1, 0, 3, 1, 123]],
    ['diff.emperor', 10, 0, -200, [1, 0, 3, 1, 148]],
  ] as const) {
    state.meta.setup.difficulty = level;
    const { aiTopChoices, aiWarMotivation, victoryDenialMax, aiEnvoyKeep, ratioHumanDivisorPct } =
      difficultyRow(state, ctx);
    expect([
      aiTopChoices,
      aiWarMotivation,
      victoryDenialMax,
      aiEnvoyKeep,
      ratioHumanDivisorPct,
    ]).toEqual(knobs);
    state.meta.turn = grace - 1;
    expect(aiWarGate(state, ctx, 0, 1, true)).toBe('ERR_DIP_GRACE');
    state.meta.turn++;
    expect(aiWarGate(state, ctx, 0, 1, true)).toBeNull();
    state.meta.turn = border || 1;
    expect(barbarianBorderProtected(state, rules, barbarian, 1)).toBe(false);
    if (border) {
      state.meta.turn--;
      expect(barbarianBorderProtected(state, rules, barbarian, 1)).toBe(true);
      expect(barbarianBorderProtected(state, rules, barbarian, 0)).toBe(false);
    }
    expect(attitude(state, rules, 0, 1)?.lines).toContainEqual(
      expect.objectContaining({
        key: 'attitude.close_to_victory',
        value: attitudeValue,
      }),
    );
    expect(costs()).toEqual(baseline);
  }
});

test('WP-157-AC5 VIC-150: authored rows reject supplied effects', () => {
  expect(() =>
    loadRuleset((raw) =>
      Object.assign((raw['difficulties.json'] as unknown[])[0]!, { effects: [] }),
    ),
  ).toThrow(/difficulties\.json \/0: must NOT have additional properties/);
});

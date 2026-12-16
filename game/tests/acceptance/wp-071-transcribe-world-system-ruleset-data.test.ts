import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { beliefTags, checkContentRecords, readContentInputs } from '#tools/check-content.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-071-AC1 WP-071-AC2 WP-071-AC3 GP-020 GP-720: Great Person grants retain order and fixed-point values', () => {
  const { order, records } = loadRuleset();
  expect(order.person).toHaveLength(64);
  expect(order.person?.slice(0, 2)).toEqual(['person.euclid', 'person.hypatia']);
  expect(order.person?.slice(-4)).toEqual([
    'person.confucius',
    'person.zoroaster',
    'person.laozi',
    'person.bodhidharma',
  ]);
  expect(records['person.euclid']?.grants).toEqual([
    { eureka: { tech: 'tech.mathematics' } },
    { randomEureka: { count: 1, eras: ['era.medieval'] } },
  ]);
  expect(records['person.homer']).toMatchObject({
    greatWorkCulture: 20,
    grants: [{ greatWork: {} }, { culture: { amount: 400 } }],
  });
  const projects = ['proj.launch_booster', 'proj.launch_guidance', 'proj.launch_capsule'];
  expect(records['person.robert_goddard']).toMatchObject({
    grants: [{ eureka: { tech: 'tech.combustion' } }],
    legacy: [{ kind: 'production.pct', params: { class: 'project', pct: 15, item: projects } }],
  });
  for (const project of projects)
    expect(records[project]).toMatchObject({
      kind: 'victory',
      victory: 'science',
      tech: 'tech.rocketry',
      baseCost: 5000,
      requiresDistrict: 'dist.industrial_zone',
      requiresBuilding: 'bld.factory',
      onePerCityGroup: 'launch',
    });
});

test('WP-071-AC3: science launch projects require a positive amount in the shared cost constant', () => {
  const file = 'constants/vic.json';
  const readJson = (path: string) =>
    JSON.parse(readFileSync(new URL('../../data/' + path, import.meta.url), 'utf8'));
  const raw = {
    'manifest.json': { version: '0.1.0', files: [file, 'projects.json'] },
    'projects.json': readJson('rules/projects.json'),
  };
  const schemas = { 'projects.schema.json': readJson('schema/projects.schema.json') };
  for (const cell of [
    { kind: 'amount', value: 0 },
    { kind: 'amount', value: -500 },
    { kind: 'int', value: 500 },
  ])
    expect(() => buildRuleset({ ...raw, [file]: { SPACE_COMPONENT_COST: cell } }, schemas)).toThrow(
      /\/proj\.launch_booster\/baseCost: VIC\.SPACE_COMPONENT_COST must be a positive amount/,
    );
});

test('WP-071-AC1 WP-071-AC2 WP-071-AC3 DIST-760 DIST-850 DIST-860: world wonders retain placement, costs and completion grants', () => {
  const { order, records } = loadRuleset();
  expect(order.won).toHaveLength(18);
  expect(records['won.great_library']).toMatchObject({
    cost: 2600,
    placement: [
      { kind: 'flat' },
      { kind: 'adjacentDistrict', district: 'dist.campus', building: 'bld.library' },
    ],
  });
  expect(records['won.forbidden_city']?.onComplete).toEqual([
    { kind: 'grant', scope: 'civ', params: { freePolicy: 1 }, when: [] },
  ]);
});

test('WP-071-AC1 WP-071-AC2 WP-071-AC3 GP-010 GP-620: Great Person classes refer to earned civilian units', () => {
  const { order, records } = loadRuleset();
  const classes = ['scientist', 'engineer', 'merchant', 'general', 'admiral', 'prophet', 'artist'];
  expect(order.gp).toEqual(classes.map((name) => 'gp.great_' + name));
  expect(records['uclass.great_person']?.military).toBe(false);
  for (const [order, name] of classes.entries()) {
    const unit = name === 'prophet' ? null : 'unit.great_' + name;
    const aura = name === 'general' ? 'land' : name === 'admiral' ? 'naval' : null;
    expect(records['gp.great_' + name]).toMatchObject({ unitType: unit, aura, order });
    if (unit)
      expect(records[unit]).toMatchObject({
        class: 'uclass.great_person',
        domain: 'land',
        era: 'era.classical',
        moves: 16,
        sight: 2,
        cost: null,
        buildable: false,
        goldPurchase: false,
      });
  }
});

test('WP-071-AC1 WP-071-AC2 WP-071-AC3 REL-130 REL-440 REL-620: belief rows preserve canonical effects', () => {
  const { order, records } = loadRuleset();
  expect(order.bel).toEqual([
    'bel.earth_spirits',
    'bel.sacred_path',
    'bel.stone_circles',
    'bel.fertility_rites',
    'bel.river_goddess',
    'bel.city_patron_goddess',
    'bel.divine_spark',
    'bel.god_of_the_forge',
    'bel.god_of_the_sea',
    'bel.tithe',
    'bel.pilgrimage',
    'bel.world_church',
    'bel.cross_cultural_dialogue',
    'bel.work_ethic',
    'bel.choral_music',
    'bel.feed_the_world',
    'bel.jesuit_education',
    'bel.scripture',
    'bel.holy_order',
    'bel.defender_of_the_faith',
    'bel.crusade',
    'bel.meeting_house',
    'bel.wat',
    'bel.dar_e_mehr',
    'bel.stupa',
  ]);
  expect(records['bel.earth_spirits']?.effects).toEqual([
    {
      kind: 'yield.perDistrictNeighbour',
      scope: 'allCities',
      when: [],
      params: {
        district: 'dist.holy_site',
        terrains: ['ter.desert', 'ter.tundra', 'ter.snow'],
        excludeMountain: true,
        yield: 'faith',
        amount: 10,
      },
    },
  ]);
  expect(records['bel.world_church']?.effects).toEqual([
    {
      kind: 'yield.perForeignFollowers',
      scope: 'civ',
      when: [],
      params: { yield: 'culture', per: 4 },
    },
  ]);
  expect(records['bel.holy_order']?.effects).toContainEqual({
    kind: 'unitCap.flat',
    scope: 'civ',
    when: [],
    params: { unit: 'unit.missionary', amount: 1 },
  });
});

test('WP-071-AC2 WP-071-AC3: every belief has nonempty AI tags matching its effects', () => {
  const { order, records } = loadRuleset();
  for (const id of order.bel!) {
    const { aiTags, effects } = records[id]!;
    expect(aiTags, id).toEqual(beliefTags(effects));
    expect(aiTags, id).not.toEqual([]);
  }
  expect(records['bel.fertility_rites']?.aiTags).toEqual(['growth', 'unitGrant']);
  expect(records['bel.holy_order']?.aiTags).toEqual(['faithPurchase', 'religionSpread']);
  const { catalog, files } = readContentInputs();
  const row = files['beliefs.json']![0] as Record<string, unknown>;
  expect(
    checkContentRecords({ 'beliefs.json': [{ ...row, aiTags: ['combat'] }] }, catalog, new Set()),
  ).toEqual(['ERROR content data/rules/beliefs.json: bel.earth_spirits: expected aiTags [yields]']);
});

test('WP-071-AC1 WP-071-AC2 WP-071-AC3 ERA-210 ERA-250: historic moments and dedications preserve their canonical order and links', () => {
  const { order, records, constants } = loadRuleset();
  expect(order.moment).toHaveLength(32);
  expect(order.moment?.slice(-6)).toEqual([
    'moment.ded_district',
    'moment.ded_eureka',
    'moment.ded_trade_route',
    'moment.ded_kill',
    'moment.ded_city_captured',
    'moment.granted',
  ]);
  expect(order.ded).toEqual([
    'ded.monumentality',
    'ded.free_inquiry',
    'ded.reform_the_coinage',
    'ded.to_arms',
  ]);
  for (const id of order.ded!)
    expect(records[id]?.moments).toEqual(
      order.moment?.filter((moment) => records[moment]?.dedication === id),
    );
  expect(records['moment.ded_kill']).toMatchObject({
    score: 1,
    limit: 'maxPerTurn',
    limitN: 3,
    eraFrom: 'era.classical',
    eraTo: 'era.modern',
    triggers: ['UnitRemoved'],
  });
  expect(constants.ERA?.TO_ARMS_KILLS_PER_TURN).toBe(3);
  expect(records['moment.granted']).toMatchObject({ score: null, triggers: ['EffectGranted'] });
});

test('WP-071-AC3 ERA-250: the To Arms! moment rejects a missing per-turn limit constant', () => {
  const readRule = (path: string) =>
    JSON.parse(readFileSync(new URL('../../data/rules/' + path, import.meta.url), 'utf8'));
  const readSchema = (path: string) =>
    JSON.parse(readFileSync(new URL('../../data/schema/' + path, import.meta.url), 'utf8'));
  const files = ['moments.json', 'dedications.json', 'eras.json', 'constants/era.json'];
  const raw = Object.fromEntries(files.map((file) => [file, readRule(file)]));
  raw['manifest.json'] = { version: '0.1.0', files };
  delete raw['constants/era.json'].TO_ARMS_KILLS_PER_TURN;
  expect(() =>
    buildRuleset(raw, {
      'moments.schema.json': readSchema('moments.schema.json'),
      'dedications.schema.json': readSchema('dedications.schema.json'),
      'eras.schema.json': readSchema('eras.schema.json'),
    }),
  ).toThrow(/limitN: unknown constant ERA\.TO_ARMS_KILLS_PER_TURN/);
});

test('WP-071-AC1 WP-071-AC2 DIP-120 DIP-190: diplomacy preserves groups and loads fixed-point values and constant names', () => {
  const { attitudeModifiers, promises, casusBelli, constants, order, records } = loadRuleset();
  expect(order.attitude).toHaveLength(33);
  expect(order.attitude?.[0]).toBe('attitude.years_of_peace');
  expect(attitudeModifiers?.['attitude.denounced_us']).toBe(records['attitude.denounced_us']);
  expect(attitudeModifiers?.['attitude.denounced_us']).toMatchObject({
    holdTurns: 20,
    value: -150,
    decayPerTurn: 10,
  });
  expect(attitudeModifiers?.['attitude.denounced_friend']).toMatchObject({
    value: null,
    cap: -100,
    decayPerTurn: 2,
  });
  expect(promises?.['promise.stop_converting']).toMatchObject({
    trigger: 'converted',
    breaksOn: 'ReligionSpread',
  });
  expect(casusBelli?.['casus.justified']).toMatchObject({
    declarationGrievance: 'G_JUSTIFIED',
    halvesCapture: true,
  });
  expect(constants.DIP?.G_FORMAL).toBe(400);
});

test('WP-071-AC1 WP-071-AC2 WORLD-610 WORLD-660: register canonical natural wonders and their exact yield parts', () => {
  const { order, records } = loadRuleset();
  expect(order.nw).toEqual([
    'nw.mount_kilimanjaro',
    'nw.torres_del_paine',
    'nw.great_barrier_reef',
    'nw.matterhorn',
    'nw.crater_lake',
    'nw.cerro_de_potosi',
    'nw.uluru',
  ]);
  expect(records['nw.great_barrier_reef']).toMatchObject({
    tiles: 2,
    passable: true,
    workable: true,
    tileYields: { food: 20, production: 10, science: 20 },
    site: 'nw.great_barrier_reef',
  });
  expect(records['nw.matterhorn']).toMatchObject({
    relief: 'mountain',
    passable: false,
    workable: false,
    effects: [
      { kind: 'moves.ignoreTerrain', params: { what: 'hills' } },
      {
        kind: 'combat.strength',
        params: { amount: 3 },
        when: [{ kind: 'combat.ownTile', params: { in: 'hills' } }],
      },
    ],
  });
  expect(records['nw.cerro_de_potosi']).toMatchObject({
    adjacentYields: { gold: 20 },
    effects: [{ kind: 'tradeRoute.yield', params: { amount: 30 } }],
  });
});

test('WP-071-AC1 WP-071-AC2 WP-071-AC3 CS-520: load the eight suzerain bonuses with resolved effect constants', () => {
  const rules = loadRuleset();
  expect(rules.order.cs).toEqual([
    'cs.geneva',
    'cs.antananarivo',
    'cs.jerusalem',
    'cs.zanzibar',
    'cs.mogadishu',
    'cs.kabul',
    'cs.brussels',
    'cs.auckland',
  ]);
  expect(rules.constants.CS).toMatchObject({ CS_TIER_YIELD: 20, CS_TIER_GOLD: 40 });
  expect(rules.cityStates!['cs.geneva']).toMatchObject({
    effects: [{ kind: 'yield.pct', params: { pct: 10 }, when: [{ kind: 'civ.noMajorWar' }] }],
  });
  expect(rules.cityStates!['cs.mogadishu']).toMatchObject({
    effects: [
      { kind: 'tradeRoute.plunderImmune' },
      { kind: 'tradeRoute.yield', params: { amount: 20 } },
    ],
  });
  expect(rules.cityStates!['cs.auckland']).toMatchObject({
    effects: [
      {
        params: { amount: 10 },
        when: [{ kind: 'tile.terrain', params: { terrain: 'ter.coast' } }],
      },
      {
        params: { amount: 10 },
        when: [
          { kind: 'tile.terrain' },
          { kind: 'civ.eraAtLeast', params: { era: 'era.industrial' } },
        ],
      },
    ],
  });
});

test('WP-071-AC1 WP-071-AC2 WP-071-AC3 CS-040: register the six city-state kinds in canonical order', () => {
  const rules = loadRuleset();
  const cityStateKinds = rules.cityStateKinds!;
  expect(Object.keys(cityStateKinds)).toEqual([
    'scientific',
    'cultural',
    'religious',
    'trade',
    'militaristic',
    'industrial',
  ]);
  expect(Object.values(cityStateKinds).map(({ colourIndex }) => colourIndex)).toEqual([
    8, 9, 10, 11, 12, 13,
  ]);
  expect(cityStateKinds.trade).toMatchObject({
    district: 'dist.commercial_hub',
    tierAmount: 'CS_TIER_GOLD',
  });
  expect(cityStateKinds.militaristic).toMatchObject({ unitsOnly: true });
  expect(cityStateKinds.industrial).toMatchObject({
    district: 'dist.industrial_zone',
    gpClass: 'gp.great_engineer',
  });
  for (const { district, gpClass, preferredQuest } of Object.values(cityStateKinds)) {
    expect(rules.records[String(district)]).toBeDefined();
    if (gpClass !== null) expect(rules.records[String(gpClass)]).toBeDefined();
    expect(rules.quests?.[String(preferredQuest)]).toBeDefined();
  }
});

test('WP-071-AC1 WP-071-AC2 WP-071-AC6 ERA-010: the six eras retain canonical column ranges and threshold references', () => {
  const rules = loadRuleset();
  expect(rules.order.era?.map((id) => rules.records[id]?.columns)).toEqual([
    [1, 2],
    [3, 4],
    [5, 6],
    [7, 8],
    [9, 10],
    [11, 13],
  ]);
  const thresholds = ['minTurns', 'maxTurns', 'darkBase', 'goldenBase'];
  expect(
    rules.order.era?.map((id) =>
      thresholds.map((field) => rules.constants.ERA?.[String(rules.records[id]?.[field])] ?? null),
    ),
  ).toEqual([
    [40, 60, 10, 22],
    [20, 40, 7, 16],
    [20, 40, 7, 16],
    [20, 40, 7, 16],
    [20, 40, 7, 16],
    [null, null, null, null],
  ]);
  expect(rules.order.era?.map((id) => rules.records[id]?.scored)).toEqual([
    true,
    true,
    true,
    true,
    true,
    false,
  ]);
  expect(loadRuleset()).toEqual(rules);
});

test('WP-071-AC3 WP-071-AC4 WP-071-AC5 ARCH-730: Era names resolve and frozen rows retain strict threshold references', () => {
  const text = readFileSync(new URL('../../data/rules/eras.json', import.meta.url), 'utf8');
  expect(
    readFileSync(new URL('../fixtures/ruleset/eras.json', import.meta.url)).byteLength,
  ).toBeGreaterThan(0);
  const rows = JSON.parse(text);
  const schema = JSON.parse(
    readFileSync(new URL('../../data/schema/eras.schema.json', import.meta.url), 'utf8'),
  );
  const labels = JSON.parse(
    readFileSync(new URL('../../data/i18n/en/empire.json', import.meta.url), 'utf8'),
  );
  const ancientLabels = JSON.parse(
    readFileSync(new URL('../../data/i18n/en/ancient.json', import.meta.url), 'utf8'),
  );
  expect(
    loadRuleset().order.era?.map((id) => {
      const key = id.toUpperCase().replace('.', '_') + '_NAME';
      return labels[key] ?? ancientLabels[key];
    }),
  ).toEqual(['Ancient', 'Classical', 'Medieval', 'Renaissance', 'Industrial', 'Modern']);
  rows[0].minTurns = 'ERA_MAX_TURNS';
  expect(() =>
    buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: ['eras.json'] },
        'eras.json': rows,
      },
      { 'eras.schema.json': schema },
    ),
  ).toThrow(/eras.json \/0\/minTurns:.*allowed values/i);
});

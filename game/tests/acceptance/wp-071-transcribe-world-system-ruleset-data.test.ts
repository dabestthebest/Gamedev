import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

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
  expect(readFileSync(new URL('../fixtures/ruleset/eras.json', import.meta.url), 'utf8')).toBe(
    text,
  );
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

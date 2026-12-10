import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { applyCommand, availableResearch } from '#rules/api.ts';
import { validatePackage } from '#tools/guard.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

test('WP-053-AC1 TECH-040 DIST-590 UNIT-010: empire records resolve their canonical unlocks and effects', () => {
  const { order, records } = loadRuleset();
  expect(order.abl).toHaveLength(24);
  expect(records['abl.urban_defenses']).toEqual({
    id: 'abl.urban_defenses',
    tech: 'tech.steel',
  });
  expect(records['unit.catapult']).toMatchObject({
    class: 'uclass.siege',
    tech: 'tech.mathematics',
    bombard: 35,
    cost: 950,
    upgradesTo: 'unit.trebuchet',
  });
  expect(records['bld.art_museum']).toMatchObject({
    requires: 'bld.amphitheater',
    greatWorkSlots: ['art', 'art', 'art'],
    effects: [{ kind: 'yield.flat', params: { yield: 'culture', amount: 20 } }],
  });
  expect(records['proj.campus_research_grants']).toMatchObject({
    kind: 'district',
    requiresDistrict: 'dist.campus',
    baseCost: 500,
    yieldPct: 25,
    gpClass: 'gp.great_scientist',
    purchasable: false,
  });
  expect(records['imp.road']).toMatchObject({ tech: null, buildable: false, loot: false });
});

test('WP-053-AC1 UNIT-860: all nine promotion trees retain their alternative prerequisites and strict effects', () => {
  const rules = testRuleset();
  expect(rules.order.promo).toHaveLength(45);
  expect(rules.records['promo.marauding']).toMatchObject({
    requires: ['promo.barding'],
    effects: [
      { kind: 'combat.strength', params: { amount: 7 } },
      {
        kind: 'combat.strength',
        params: { amount: 7 },
        when: [
          { kind: 'combat.role', params: { is: 'attack' } },
          { kind: 'combat.opponentKind', params: { in: ['unit'] } },
          { kind: 'combat.opponentOnDistrictOrFort', params: {} },
        ],
      },
    ],
  });
  expect(rules.records['promo.breakthrough']).toMatchObject({
    requires: ['promo.rout', 'promo.marauding'],
    effects: [
      { kind: 'capability.flag', params: { flag: 'extraAttack' } },
      { kind: 'capability.flag', params: { flag: 'moveAfterAttack' } },
    ],
  });
  expect(() =>
    withRules(rules, {
      'promotions.json': {
        'promo.echelon': {
          effects: [
            {
              kind: 'combat.strength',
              scope: 'units',
              params: { amount: 5 },
              when: [{ kind: 'combat.opponentClass', params: { in: ['uclass.unknown'] } }],
            },
          ],
        },
      },
    }),
  ).toThrow(/unknown reference uclass.unknown/);
});

test('WP-053-AC1 DIST-370: Shipyard resolves strictly typed district adjacency and owned terrain yields', () => {
  const base = testRuleset();
  const shipyard = base.records['bld.shipyard']!;
  expect(shipyard).toMatchObject({
    district: 'dist.harbor',
    requires: 'bld.lighthouse',
    cost: 2300,
    maintenance: 20,
    effects: [
      { kind: 'yield.fromAdjacency', params: { yield: 'production', district: 'dist.harbor' } },
      {
        kind: 'yield.perTile',
        params: { yield: 'production', amount: 10, terrain: 'ter.coast', unimproved: true },
      },
    ],
  });
  const change = (kind: string, params: object) =>
    withRules(base, {
      'buildings.json': {
        'bld.shipyard': { effects: [{ kind, params, scope: 'thisCity', when: [] }] },
      },
    });
  expect(() =>
    change('yield.fromAdjacency', { yield: 'production', district: 'dist.unknown' }),
  ).toThrow(/unknown reference dist.unknown/);
  expect(() =>
    change('yield.perTile', { yield: 'production', amount: 1, terrain: 'dist.harbor' }),
  ).toThrow(/terrain.*idCategory/);
  expect(() => change('yield.perTile', { yield: 'production', amount: 1 })).toThrow(/oneOf/);
});

test('WP-053-AC1 DIST-520: Library and Barracks retain their canonical requirements and effects', () => {
  const { records } = loadRuleset();
  expect(records['bld.library']).toMatchObject({
    district: 'dist.campus',
    tech: 'tech.writing',
    cost: 700,
    maintenance: 10,
    effects: [{ kind: 'yield.flat', params: { yield: 'science', amount: 20 } }],
  });
  expect(records['bld.barracks']).toMatchObject({
    district: 'dist.encampment',
    tech: 'tech.bronze_working',
    cost: 700,
    maintenance: 10,
    effects: [
      { kind: 'yield.flat', params: { yield: 'production', amount: 20 } },
      { kind: 'housing.flat', params: { amount: 10 } },
      { kind: 'xp.pct', params: { domain: 'land', pct: 25 } },
    ],
  });
});

test('WP-053-AC1 DIST-010 DIST-330 DIST-550: world-system building prerequisites use canonical districts and effects', () => {
  const { records } = loadRuleset();
  expect(records['bld.university']).toMatchObject({
    district: 'dist.campus',
    requires: 'bld.library',
    tech: 'tech.education',
    cost: 2000,
    effects: [
      { kind: 'yield.flat', params: { yield: 'science', amount: 40 } },
      { kind: 'housing.flat', params: { amount: 10 } },
    ],
  });
  expect(records['bld.lighthouse']).toMatchObject({
    district: 'dist.harbor',
    cost: 950,
    effects: [
      { kind: 'yield.flat', params: { yield: 'food', amount: 10 } },
      { kind: 'yield.flat', params: { yield: 'gold', amount: 10 } },
      { kind: 'housing.flat', params: { amount: 10 } },
      { kind: 'housing.flat', params: { amount: 10 }, when: [{ kind: 'coastal', params: {} }] },
      { kind: 'xp.pct', params: { domain: 'naval', pct: 25 } },
    ],
  });
  expect(records['dist.industrial_zone']).toMatchObject({
    adjacencyYield: 'production',
    gpClass: 'gp.great_engineer',
    adjacency: [
      { match: 'district:dist.aqueduct', value: 20 },
      { match: 'strategicResource', value: 10 },
      { match: 'improvement:imp.quarry', value: 10 },
      { match: 'relief:mountain', value: 10, requiresWonder: 'won.machu_picchu' },
      { match: 'improvement:imp.mine', value: 5 },
      { match: 'improvement:imp.lumber_mill', value: 5 },
      { match: 'district', value: 5 },
    ],
  });
  expect(records['bld.workshop']).toMatchObject({
    district: 'dist.industrial_zone',
    cost: 1550,
    effects: [{ kind: 'yield.flat', params: { yield: 'production', amount: 30 } }],
  });
  for (const [id, requires, cost, amount] of [
    ['bld.factory', 'bld.workshop', 2650, 30],
    ['bld.power_plant', 'bld.factory', 4650, 40],
  ] as const) {
    expect(records[id]).toMatchObject({
      district: 'dist.industrial_zone',
      requires,
      cost,
      aoe: {
        range: 6,
        effects: [{ kind: 'yield.flat', params: { yield: 'production', amount } }],
      },
    });
  }
});

test('WP-053-AC1 WORLD-240: the whole barbarian roster is registered with matching tech unlocks', () => {
  const { records } = loadRuleset();
  const eligible = {
    'uclass.melee': [
      'warrior',
      'swordsman',
      'man_at_arms',
      'musketman',
      'line_infantry',
      'infantry',
    ],
    'uclass.anti_cavalry': ['spearman', 'pikeman', 'pike_and_shot', 'at_crew'],
    'uclass.ranged': ['archer', 'crossbowman', 'field_cannon', 'machine_gun'],
    'uclass.naval_melee': ['galley', 'caravel', 'ironclad', 'destroyer'],
  };
  for (const [unitClass, names] of Object.entries(eligible)) {
    expect(records[unitClass]?.military).toBe(true);
    for (const name of names) {
      const id = 'unit.' + name;
      const row = records[id]!;
      expect(row).toMatchObject({ class: unitClass, replaces: null, goldPurchase: true });
      if (typeof row.tech === 'string') expect(records[row.tech]?.unlocks).toContain(id);
      if (typeof row.upgradesTo === 'string')
        expect(records[row.upgradesTo]?.class).toBe(unitClass);
    }
  }
  expect(records['imp.barbarian_camp']).toMatchObject({
    buildable: false,
    tech: null,
    builtBy: [],
    loot: false,
  });
});

const root = new URL('../../../', import.meta.url);
const book = new URL('plan/repo/docs/design/', root);

test('WP-053-AC1 WP-053-AC2 WP-053-AC3 WP-053-AC4 TECH-010 TECH-020 TECH-030 TECH-050: the complete tree matches the published table and Rocketry requires it', () => {
  const table = readFileSync(new URL('technology.md', book), 'utf8')
    .split('### 3.2 The 40 technologies')[1]!
    .split('### 3.3')[0]!;
  const inline = (cell: string) =>
    Array.from(cell.matchAll(/`([a-z]+\.[a-z0-9_]+)`/g), (match) => match[1]);
  const rules = loadRuleset();
  const ids: string[] = [];
  for (const line of table.split('\n').filter((line) => line.startsWith('| `tech.'))) {
    const [idCell, , era, col, row, prerequisites, cost, unlocks] = line
      .split('|')
      .slice(1)
      .map((cell) => cell.trim());
    const id = inline(idCell!)[0]!;
    expect(rules.records[id]).toEqual({
      id,
      era: 'era.' + era!.toLowerCase(),
      col: Number(col),
      row: Number(row),
      prerequisites: inline(prerequisites!),
      cost: 10 * Number(cost),
      unlocks: inline(unlocks!),
    });
    for (const prerequisite of inline(prerequisites!)) expect(ids).toContain(prerequisite);
    ids.push(id);
  }
  expect(ids).toHaveLength(40);
  expect(rules.order.tech).toEqual([...ids, 'tech.future_tech']);
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const prerequisite of rules.records[id]!.prerequisites as string[]) visit(prerequisite);
  };
  visit('tech.rocketry');
  expect(seen).toEqual(new Set(ids));
});

test('WP-053-AC2 TECH-030 TECH-040: research keeps learned technologies and requires both prerequisites', () => {
  const { state, ctx } = makeState(['g.']);
  const research = (state.tech.civs[0] = {
    known: [],
    queue: [] as NonNullable<(typeof state.tech.civs)[number]>['queue'],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  });
  const round = () =>
    state.civs
      .filter(({ alive }) => alive)
      .flatMap(({ id: civ }) => {
        const result = applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx);
        if (!result.ok) throw new Error(result.reason);
        return result.events;
      });
  const setResearch = (queue: typeof research.queue) =>
    applyCommand(state, { type: 'SetResearch', civ: 0, queue }, ctx);

  expect(setResearch(['tech.pottery', 'tech.writing'])).toMatchObject({
    ok: false,
    reason: 'ERR_RESEARCH_PREREQUISITE',
    params: { prerequisite: 'tech.astrology' },
  });
  expect(research.queue).toEqual([]);
  expect(setResearch(['tech.pottery', 'tech.astrology', 'tech.writing']).ok).toBe(true);
  for (const [tech, cost] of [
    ['tech.pottery', 160],
    ['tech.astrology', 160],
    ['tech.writing', 400],
  ] as const) {
    research.overflow = cost;
    expect(round()).toContainEqual(
      expect.objectContaining({ type: 'TechResearched', civ: 0, tech }),
    );
    expect(availableResearch(state, ctx.rules, 0)).not.toContain(tech);
    expect(availableResearch(state, ctx.rules, 0).includes('tech.writing')).toBe(
      tech === 'tech.astrology',
    );
  }
  round();
  expect(research.known).toEqual(['tech.pottery', 'tech.astrology', 'tech.writing']);
  expect(state.tech.civs[1]?.known ?? []).toEqual([]);
});

test('WP-053-AC4 WP-053-AC5 WP-053-AC6: shipped empire records resolve costs, prerequisites and English text', () => {
  const rules = loadRuleset();
  expect(rules.records['bld.medieval_walls']).toMatchObject({
    cost: 1600,
    requires: 'bld.ancient_walls',
    tech: 'tech.castles',
    era: 'era.medieval',
  });
  expect(rules.records['dist.entertainment_complex']).toMatchObject({
    baseCost: 750,
    tech: 'tech.horseback_riding',
  });
  expect(rules.records['bld.arena']).toMatchObject({
    district: 'dist.entertainment_complex',
    cost: 1200,
  });
  expect(rules.constants.TILE).toMatchObject({
    ROAD_COST_TIER1: 4,
    ROAD_COST_TIER2: 4,
    ROAD_COST_TIER3: 2,
    ROAD_COST_TIER4: 1,
  });
  const strings = JSON.parse(
    readFileSync(new URL('game/data/i18n/en/empire.json', root), 'utf8'),
  ) as Record<string, string>;
  for (const [key, value] of Object.entries(strings)) {
    expect(value.trim()).not.toBe('');
    expect(
      rules.records[
        key
          .replace(/_(NAME|DESC)$/, '')
          .toLowerCase()
          .replace('_', '.')
      ],
    ).toBeDefined();
  }
});

test('WP-053-AC4 WP-053-AC5 ARCH-740 TILE-510 DIST-480 DIST-550: loads canonical improvements and entertainment upgrades', () => {
  const { records } = loadRuleset();
  expect(records['imp.farm']).toMatchObject({
    tech: null,
    yields: { food: 10 },
    housing: 5,
    withoutResource: {
      tiles: [
        { terrain: 'ter.grassland', relief: 'flat' },
        { terrain: 'ter.plains', relief: 'flat' },
      ],
      features: ['feat.floodplains'],
    },
  });
  expect(records['imp.mine']).toMatchObject({
    tech: 'tech.mining',
    yields: { production: 10 },
    housing: 0,
  });
  expect(records['imp.offshore_platform']).toMatchObject({
    domain: 'water',
    resources: ['res.oil'],
  });
  expect(records['bld.sewer']).toMatchObject({ requiresDistrict: 'dist.aqueduct', cost: 1600 });
  expect(records['bld.zoo']).toMatchObject({
    requires: 'bld.arena',
    aoe: { range: 6, effects: [{ kind: 'amenity.flat', params: { amount: 1 } }] },
  });
  expect(records['bld.stadium']).toMatchObject({
    requires: 'bld.zoo',
    aoe: { range: 6, effects: [{ kind: 'amenity.flat', params: { amount: 2 } }] },
  });
});

test('WP-053-AC4 WP-053-AC5 WP-053-AC6 UNIT-010 UNIT-020 DIST-010 DIST-330: ships and Harbor load with canonical stats and cross-links', () => {
  const { records } = loadRuleset();
  expect(records['uclass.naval_melee']?.military).toBe(true);
  expect(records['uclass.naval_ranged']?.military).toBe(true);
  expect(records['unit.galley']).toMatchObject({
    class: 'uclass.naval_melee',
    domain: 'naval',
    era: 'era.ancient',
    tech: 'tech.sailing',
    cs: 30,
    rs: null,
    range: null,
    moves: 12,
    sight: 2,
    cost: 500,
    resource: null,
    upkeep: 10,
    upgradesTo: 'unit.caravel',
  });
  expect(records['unit.quadrireme']).toMatchObject({
    class: 'uclass.naval_ranged',
    domain: 'naval',
    era: 'era.classical',
    tech: 'tech.shipbuilding',
    cs: 20,
    rs: 25,
    range: 1,
    moves: 12,
    sight: 2,
    cost: 950,
    resource: null,
    upkeep: 20,
    upgradesTo: 'unit.frigate',
  });
  expect(records['dist.harbor']).toMatchObject({
    tech: 'tech.shipbuilding',
    specialty: true,
    baseCost: 750,
    maintenance: 0,
    placement: { domain: 'water', waterTerrains: ['ter.coast', 'ter.lake'] },
    adjacencyYield: 'gold',
    gpClass: 'gp.great_admiral',
    specialistYield: { food: 10, gold: 20 },
    flags: { spawnsNaval: true, navalProduction: true, tradeCapacity: true },
  });
  expect(records['dist.harbor']?.adjacency).toEqual([
    { match: 'district:dist.city_center', value: 20 },
    { match: 'waterResource', value: 10 },
    { match: 'district', value: 5 },
  ]);
  expect(records['tech.sailing']?.unlocks).toContain('unit.galley');
  expect(records['tech.shipbuilding']?.unlocks).toEqual(
    expect.arrayContaining(['unit.quadrireme', 'dist.harbor']),
  );
});

test('WP-053-AC4 ARCH-730 DIST-010 DIST-350: Campus ships with the canonical science profile', () => {
  const { records } = loadRuleset();
  expect(records['dist.campus']).toMatchObject({
    tech: 'tech.writing',
    specialty: true,
    baseCost: 750,
    maintenance: 10,
    placement: { domain: 'land' },
    adjacencyYield: 'science',
    gpClass: 'gp.great_scientist',
    specialistYield: { science: 20 },
    lootYield: 'science',
    plan: { weights: { science: 150 }, minAdjacency: 10 },
  });
  expect(records['dist.campus']?.adjacency).toEqual([
    { match: 'naturalWonder:nw.great_barrier_reef', value: 20 },
    { match: 'relief:mountain', value: 10 },
    { match: 'feature:feat.rainforest', value: 5 },
    { match: 'district', value: 5 },
  ]);
  expect(records['tech.writing']?.unlocks).toContain('dist.campus');
});

test('WP-053-AC4 ARCH-730 DIST-010 DIST-400 DIST-410: policy prerequisites use canonical district and building profiles', () => {
  const { records } = loadRuleset();
  expect(records['dist.holy_site']).toMatchObject({
    tech: 'tech.astrology',
    gpClass: 'gp.great_prophet',
    specialistYield: { faith: 20 },
    adjacency: [
      { match: 'naturalWonder:any', value: 20 },
      { match: 'relief:mountain', value: 10 },
      { match: 'feature:feat.woods', value: 5 },
      { match: 'district', value: 5 },
    ],
  });
  expect(records['dist.encampment']).toMatchObject({
    tech: 'tech.bronze_working',
    placement: { notAdjacentOwnCenter: true },
    flags: { spawnsLand: true, pillageable: false },
    specialistYield: { production: 10, gold: 20 },
  });
  expect(records['dist.theater_square']).toMatchObject({
    tech: 'tech.drama_poetry',
    adjacencyYield: 'culture',
    specialistYield: { culture: 20 },
    plan: { weights: { culture: 150 } },
  });
  expect(records['dist.commercial_hub']).toMatchObject({
    tech: 'tech.currency',
    adjacencyYield: 'gold',
    specialistYield: { gold: 40 },
    flags: { tradeCapacity: true },
  });
  for (const [id, district, requires, cost, maintenance, yieldKind, amount] of [
    ['bld.shrine', 'dist.holy_site', null, 550, 10, 'faith', 20],
    ['bld.temple', 'dist.holy_site', 'bld.shrine', 950, 20, 'faith', 40],
    ['bld.market', 'dist.commercial_hub', null, 950, 0, 'gold', 30],
    ['bld.bank', 'dist.commercial_hub', 'bld.market', 2300, 0, 'gold', 50],
  ] as const) {
    expect(records[id]).toMatchObject({
      district,
      requires,
      cost,
      maintenance,
      specialistSlots: 1,
      gpp: 10,
      effects: [{ kind: 'yield.flat', params: { yield: yieldKind, amount } }],
    });
  }
});

test('WP-053-AC5: roster assertion edits require protected-test approval', () => {
  const catalog = new URL('plan/repo/docs/workpackages/index.json', root);
  const { wps } = JSON.parse(readFileSync(catalog, 'utf8')) as {
    wps: Parameters<typeof validatePackage>[0][];
  };
  const pkg = wps.find(({ id }) => id === 'WP-053')!;
  const testPath =
    'tests/acceptance/wp-007-transcribe-the-vertical-slice-ruleset-and-strings.test.ts';
  const edits = [
    {
      path: 'game/' + testPath,
      addedFile: false,
      addedLines: [],
      lineCount: 1,
    },
  ];
  expect(validatePackage(pkg, edits, [], [], true)).toEqual([]);
  expect(validatePackage(pkg, edits, [], [], false)).toEqual([
    `ERROR guard: ${testPath} requires test-change-approved`,
  ]);
});

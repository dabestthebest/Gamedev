import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { checkMilestoneRoster, milestoneReferences } from '#tools/check-content-m2.ts';
import { checkDocumentation } from '#tools/check-content.ts';

test('WP-071a-AC3 ARCH-745: M2 requires registered rows except explicit later-owner deferrals', () => {
  const catalog = checkDocumentation({
    'content-registry.md': [
      '| `unit` | Units | `units.json` | per row |',
      '## 3. Data tables',
      '| ID | Name |',
      '|---|---|',
      '| `unit.warrior` | Warrior |',
      '| `unit.settler` | Settler |',
      '| `unit.builder` | Builder |',
      '| `unit.missionary` | Missionary |',
    ].join('\n'),
  });
  const files = { 'units.json': [{ id: 'unit.warrior' }, { id: 'unit.settler' }] };
  const milestones = new Map([
    ['WP-007', 'M0'],
    ['WP-053', 'M2'],
    ['WP-131', 'M3'],
    ['WP-132', 'M3'],
  ]);
  const owners = {
    categories: { unit: 'WP-053' },
    records: { 'unit.missionary': 'WP-132', 'unit.settler': 'WP-007', 'unit.builder': 'WP-007' },
  };
  const references = milestoneReferences(
    ['- **UNIT-020** Uses `unit.settler`.\n- **UNIT-070** Uses `unit.builder`.'],
    ['Mentions `unit.missionary`.'],
    ['UNIT-010..UNIT-030'],
  );
  const run = (registered: Record<string, unknown>, deferred: unknown) =>
    checkMilestoneRoster({ catalog, files }, registered, deferred, milestones, owners, references)
      .problems;
  const loaded = { 'unit.warrior': {}, 'unit.settler': {} };
  const later = { id: 'unit.missionary', status: 'deferred-to-WP-132' };
  expect(run(loaded, [later])).toEqual([]);
  expect(run({}, [later])).toEqual([
    'ERROR M2 roster: unit.warrior: missing record (WP-053)',
    'ERROR M2 roster: unit.settler: missing record (WP-007)',
  ]);
  for (const status of ['deferred-to-WP-053', 'deferred-to-WP-131'])
    expect(run(loaded, [{ ...later, status }])).toEqual([
      'ERROR M2 roster: unit.missionary must name its M3-or-later owning package',
      'ERROR M2 roster: unit.missionary: missing deferral (WP-132)',
    ]);
  expect(run({ ...loaded, 'unit.missionary': {} }, [later])).toEqual([
    'ERROR M2 roster: unit.missionary is loaded; remove its deferral',
  ]);
});

function groupFixture() {
  return {
    cityStates: { 'cs.geneva': { id: 'cs.geneva', type: 'scientific', effects: [] } },
    cityStateKinds: {
      scientific: {
        district: 'dist.campus',
        tierYield: 'science',
        tierAmount: 'CS_TIER_YIELD',
        unitsOnly: false,
        preferredQuest: 'quest.eureka',
        gpClass: 'gp.great_scientist',
        colourIndex: 8,
        glyph: 'cstype/scientific',
      },
    },
    quests: {
      'quest.eureka': { id: 'quest.eureka', textKey: 'QUEST_EUREKA_DESC', targetKind: 'tech' },
    },
  };
}

function build(group: ReturnType<typeof groupFixture>) {
  const schema = JSON.parse(
    readFileSync(new URL('../../data/schema/city-states.schema.json', import.meta.url), 'utf8'),
  );
  return buildRuleset(
    {
      'manifest.json': { version: '0.1.0', files: ['city-states.json', 'fixtures.json'] },
      'city-states.json': group,
      'fixtures.json': [{ id: 'dist.campus' }, { id: 'gp.great_scientist' }],
    },
    { 'city-states.schema.json': schema, 'fixtures.schema.json': { type: 'array' } },
  );
}

test('WP-071a-AC1 ARCH-730: the registered religions, quests and constants load', () => {
  const rules = loadRuleset();
  expect(rules.order.religion).toHaveLength(8);
  expect(rules.order.quest).toHaveLength(6);
  expect(rules.constants.TRADE).toMatchObject({ INTL_BASE_GOLD: 30, ROUTE_LAND_STEP: 2 });
  expect(rules.constants.ERA).toMatchObject({ ERA_MIN_TURNS_ANCIENT: 40 });
});

test('WP-071a-AC2 WP-071a-AC6 ARCH-770: preserve groups and repeat existing ID lookups', () => {
  const group = groupFixture();
  const rules = build(group);
  expect(rules).toMatchObject(group);
  expect(rules.records['cs.geneva']).toBe(rules.cityStates!['cs.geneva']);
  expect(rules.records['quest.eureka']).toBe(rules.quests!['quest.eureka']);
  expect(Object.isFrozen(rules.cityStateKinds!.scientific)).toBe(true);
  expect(build(group)).toEqual(rules);
});

test('WP-071a-AC3 ARCH-730: reject wrong-category, missing and mismatched grouped keys', () => {
  const group = groupFixture();
  group.cityStateKinds.scientific.district = 'gp.great_scientist';
  expect(() => build(group)).toThrow(/district.*idCategory/);
  group.cityStateKinds.scientific.district = 'dist.unknown';
  expect(() => build(group)).toThrow(/unknown reference dist.unknown/);
  group.cityStateKinds.scientific.district = 'dist.campus';
  group.cityStates['cs.geneva'].id = 'cs.other';
  expect(() => build(group)).toThrow(/id must match its key/);
  group.cityStates['cs.geneva'].id = 'cs.geneva';
  group.cityStates['cs.geneva'].type = 'trade';
  expect(() => build(group)).toThrow(/unknown kind trade/);
});

test('WP-071a-AC4 WP-071a-AC5: freeze source bytes and resolve English labels and quest placeholders', () => {
  for (const file of [
    'manifest.json',
    'religions.json',
    'city-states.json',
    'constants/era.json',
    'constants/trade.json',
    'constants/cs.json',
  ]) {
    expect(readFileSync(new URL('../fixtures/ruleset/' + file, import.meta.url))).toEqual(
      readFileSync(new URL('../../data/rules/' + file, import.meta.url)),
    );
  }
  const labels = JSON.parse(
    readFileSync(new URL('../../data/i18n/en/religions.json', import.meta.url), 'utf8'),
  );
  const quests = JSON.parse(
    readFileSync(new URL('../../data/i18n/en/city-states.json', import.meta.url), 'utf8'),
  );
  expect(Object.values(labels)).toEqual([
    'Buddhism',
    'Christianity',
    'Confucianism',
    'Hinduism',
    'Islam',
    'Judaism',
    'Taoism',
    'Zoroastrianism',
  ]);
  expect(
    Object.keys(quests)
      .filter((key) => key.startsWith('QUEST_'))
      .map((key) => String(quests[key]).match(/\{[A-Za-z]+\}/)?.[0]),
  ).toEqual(['{S}', '{S}', '{tech}', '{district}', '{class}', '{S}']);
});

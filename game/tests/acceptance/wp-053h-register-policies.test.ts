import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const file = 'policies.json';
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const schema = JSON.parse(read('../../data/schema/policies.schema.json'));
const greatPeopleSchema = JSON.parse(read('../../data/schema/great-people.schema.json'));
const slots = ['opener', 'A', 'B', 'C', 'D'];
const policies = slots.map((slot) => 'pol.fixture_' + slot.toLowerCase());
const tree = {
  id: 'ptree.fixture',
  era: 3,
  policies,
  aiFocus: ['science'],
  finisher: {
    effects: [],
    grants: [{ kind: 'grant', scope: 'civ', params: { freeTech: 1 }, when: [] }],
  },
};
const rows = policies.map((id, index) => ({
  id,
  tree: tree.id,
  slot: slots[index],
  requires: index ? [policies[0]] : [],
  effects: index
    ? []
    : [{ kind: 'housing.flat', scope: 'capital', params: { amount: 2 }, when: [] }],
  grants: [],
}));
const build = (records: unknown[]) =>
  buildRuleset(
    {
      'manifest.json': { version: '0.1.0', files: [file, 'great-people.json'] },
      [file]: records,
      'great-people.json': [{ id: 'gp.great_prophet' }, { id: 'gp.great_general' }],
    },
    { 'policies.schema.json': schema, 'great-people.schema.json': greatPeopleSchema },
  );

test('WP-053h-AC1 ARCH-170 ARCH-770: the serial policy registry loads and freezes both row categories', () => {
  const manifest = JSON.parse(read('../../data/rules/manifest.json')) as { files: string[] };
  expect(manifest.files.filter((entry) => entry === file)).toEqual([file]);
  for (const entry of [file, 'manifest.json'])
    expect(read('../fixtures/ruleset/' + entry)).toBe(read('../../data/rules/' + entry));
  expect(loadRuleset().version).toBeTruthy();
  const rules = build([tree, ...rows]);
  expect(rules.order.ptree).toEqual([tree.id]);
  expect(rules.order.pol).toEqual(policies);
  expect(rules.records[tree.id]).toEqual(tree);
  expect(rules.records[policies[0]!]?.effects).toMatchObject([{ params: { amount: 20 } }]);
  expect(Object.isFrozen(rules.records[tree.id]?.finisher)).toBe(true);
});

test('WP-053h-AC3 POL-100: a policy tree has five distinct slots and policies use known slot names', () => {
  expect(() => build([{ ...tree, policies: policies.slice(1) }, ...rows])).toThrow(
    /policies.json \/0\/policies/,
  );
  expect(() =>
    build([{ ...tree, policies: [...policies.slice(1), policies[1]] }, ...rows]),
  ).toThrow(/duplicate/);
  expect(() => build([tree, { ...rows[0], slot: 'E' }, ...rows.slice(1)])).toThrow(
    /policies.json \/1\/slot/,
  );
});

test('WP-053h-AC3 POL-100 POL-150: each roster contains policies in slot order', () => {
  expect(() => build([tree, rows[0], { ...rows[1], slot: 'opener' }, ...rows.slice(2)])).toThrow(
    /pol.fixture_a.*slot A/,
  );
});

test('WP-053h-AC3 POL-100 POL-150: each roster contains policies from its own tree', () => {
  const otherPolicies = rows.map(({ id }) => id + '_other');
  const otherTree = { ...tree, id: 'ptree.other', policies: otherPolicies };
  const otherRows = rows.map((row, i) => ({ ...row, id: otherPolicies[i], tree: otherTree.id }));
  expect(() =>
    build([
      { ...tree, policies: [otherPolicies[0], ...policies.slice(1)] },
      otherTree,
      ...rows,
      ...otherRows,
    ]),
  ).toThrow(/pol.fixture_opener_other.*ptree.fixture/);
});

test('WP-053h-AC2 ARCH-730: references, grant counts and effect kinds fail closed', () => {
  expect(() => build([tree, ...rows.slice(1)])).toThrow(/unknown reference pol.fixture_opener/);
  expect(() =>
    build([tree, ...rows, { ...rows[0], id: 'pol.orphan', tree: 'ptree.missing' }]),
  ).toThrow(/unknown reference ptree.missing/);
  expect(() =>
    build([
      tree,
      ...rows,
      {
        ...rows[0],
        id: 'pol.invalid',
        grants: [{ kind: 'grant', scope: 'civ', params: { freeTech: 0 }, when: [] }],
      },
    ]),
  ).toThrow(/minimum|>= 1/);
  expect(() =>
    build([
      tree,
      ...rows,
      {
        ...rows[0],
        id: 'pol.invalid',
        effects: [{ kind: 'effect.missing', scope: 'civ', params: {}, when: [] }],
      },
    ]),
  ).toThrow(/policies.json \/6\/effects/);
});

test('WP-053h-AC2 GP-500: policy great-person grants exclude Prophets', () => {
  const withGrant = (personClass: string) => [
    tree,
    {
      ...rows[0],
      grants: [
        { kind: 'grant', scope: 'civ', params: { greatPerson: { class: personClass } }, when: [] },
      ],
    },
    ...rows.slice(1),
  ];
  expect(() => build(withGrant('gp.great_general'))).not.toThrow();
  expect(() => build(withGrant('highestPoints'))).not.toThrow();
  expect(() => build(withGrant('gp.great_prophet'))).toThrow(/policies.json \/1\/grants/);
});

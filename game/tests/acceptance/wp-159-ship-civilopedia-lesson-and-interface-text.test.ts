import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { contentRows } from '#tools/check-content.ts';
import { loadRuleset, readJson } from '#tools/validate-data.ts';

test('WP-159 prerequisite CITY-050: Settler production reads authored population cost', () => {
  const rules = loadRuleset((raw) => {
    const city = raw['constants/city.json'] as Record<string, { value: number }>;
    city.SETTLER_POP_COST!.value = 2;
  });
  const { state, ctx, units } = makeState(['gAg.g.g.'], {
    rules,
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  city.population = 4;
  state.civs[0]!.gold = 10_000;
  const result = applyCommand(
    state,
    {
      type: 'PurchaseItem',
      civ: 0,
      city: city.id,
      item: { kind: 'unit', id: 'unit.settler' },
      currency: 'gold',
    },
    ctx,
  );
  expect(result.ok).toBe(true);
  expect(city.population).toBe(2);
});

type Text = Record<string, string>;
const root = '../../data/';
const docs = readFileSync(
  new URL('../../../plan/repo/docs/design/ui-ux.md', import.meta.url),
  'utf8',
);
const part = (from: string, to: string) => docs.slice(docs.indexOf(from), docs.indexOf(to));
const cells = (table: string) =>
  table
    .split('\n')
    .filter((row) => row.startsWith('| '))
    .map((row) =>
      row
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim()),
    );
const lessons = cells(part('### 3.15 Lessons', '### 3.16 Civilopedia sections')).filter(([id]) =>
  /^`\w+`$/.test(id!),
);
const concepts = cells(part('### 3.16a Concept article facts', '### 3.17 Number formats')).slice(1);
const key = (title: string) => title.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
const pediaKey = (title: string) => 'PEDIA_CONCEPT_' + key(title);
const english = () => readJson(new URL(root + 'i18n/en/', import.meta.url)) as Record<string, Text>;
const raw = readJson(new URL(root + 'rules/', import.meta.url));
const rules = loadRuleset();

function numericReference(reference: string) {
  const parts = reference.split('.');
  if (parts[0] === 'constants' && parts.length === 3)
    return typeof rules.constants[parts[1]!]?.[parts[2]!] === 'number';
  if (parts.length !== 4) return false;
  const [file, kind, slug, field] = parts as [string, string, string, string];
  const id = kind + '.' + slug;
  const rows = contentRows(file + '.json', raw[file + '.json']);
  return (
    (rows?.some((row) => (row as { id?: string }).id === id) ?? false) &&
    typeof rules.records[id]?.[field] === 'number'
  );
}

function validateOnboarding(lessonText: Text, pedia: Text) {
  const problems: string[] = [];
  const checkCopy = (name: string, text: string | undefined, max: number) => {
    if (!text?.trim() || text.trim().split(/\s+/).length > max) problems.push(name);
    for (const [, ref] of text?.matchAll(/\{([^{}]*)\}/g) ?? [])
      if (!numericReference(ref!)) problems.push(ref!);
    if (text?.replace(/\{[^{}]*\}/g, '').match(/[{}]/)) problems.push(name);
  };
  for (const [title] of concepts) {
    const id = pediaKey(title!);
    if (pedia[id + '_TITLE'] !== title) problems.push(id + '_TITLE');
    checkCopy(id, pedia[id], 300);
  }
  for (const [id, , , highlight, copy, article] of lessons) {
    const name = 'LESSON_' + key(id!.slice(1, -1));
    const [title, ...steps] = [...copy!.matchAll(/"([^"]+)"/g)].map(([, text]) => text);
    if (lessonText[name + '_TITLE'] !== title) problems.push(name + '_TITLE');
    if (lessonText[name + '_PEDIA'] !== pediaKey(article!) || !pedia[pediaKey(article!)])
      problems.push(name + '_PEDIA');
    if (lessonText[name + '_HIGHLIGHT'] !== highlight!.replaceAll('`', '').split(', ').join(' '))
      problems.push(name + '_HIGHLIGHT');
    for (let i = 1; i <= steps.length; i++) {
      const step = name + '_STEP_' + i;
      checkCopy(step, lessonText[step], 60);
    }
    if (
      Object.keys(lessonText).filter((entry) => entry.startsWith(name + '_STEP_')).length !==
      steps.length
    )
      problems.push(name + '_STEP_COUNT');
  }
  return problems;
}

test('WP-159-AC1 AC4 AC6 UI-890 UI-900 UI-910: shipped lesson and concept text resolves twice', () => {
  expect(lessons).toHaveLength(30);
  expect(concepts).toHaveLength(23);
  const validate = () => {
    const { 'lessons.json': lessonText, 'civilopedia.json': pedia } = english();
    return validateOnboarding(lessonText!, pedia!);
  };
  expect(validate()).toEqual([]);
  expect(validate()).toEqual([]);
});

test('WP-159-AC3 UI-910: reject missing links, mistyped placeholders and invalid lesson steps', () => {
  const { 'lessons.json': lessonText, 'civilopedia.json': pedia } = english();
  expect(
    validateOnboarding(
      {
        ...lessonText,
        LESSON_START_HIGHLIGHT: 'foundCityy',
        LESSON_START_PEDIA: 'PEDIA_CONCEPT_UNKNOWN',
        LESSON_START_STEP_1: '{constants.CITY.NO_SUCH_NAME} {units.proj.utopia.baseCost}',
        LESSON_START_STEP_2: 'word '.repeat(61),
      },
      pedia!,
    ),
  ).toEqual([
    'LESSON_START_PEDIA',
    'LESSON_START_HIGHLIGHT',
    'constants.CITY.NO_SUCH_NAME',
    'units.proj.utopia.baseCost',
    'LESSON_START_STEP_2',
  ]);
});

test('WP-159-AC2 REG-040 REG-050 UI-910: every covered record has a named entry', () => {
  const bundles = english();
  const names = Object.assign({}, ...Object.values(bundles)) as Text;
  const covered =
    'ter feat res imp unit promo dist bld won proj nw tech ptree pol bel gp person civ ldr cs era ded diff'.split(
      ' ',
    );
  const ids = covered.flatMap((category) => rules.order[category] ?? []);
  expect(ids).not.toHaveLength(0);
  for (const id of ids) {
    expect(rules.records[id], id).toBeDefined();
    expect(names[key(id) + '_NAME']?.trim(), id).toBeTruthy();
  }
  for (const tree of rules.order.ptree!)
    expect(rules.records[tree]!.policies).toHaveLength(rules.constants.POL!.POLICIES_PER_TREE!);
  expect(rules.records['proj.utopia']).toMatchObject({ requiresPolicies: 20, baseCost: 4500 });
  expect(rules.records['unit.builder']).toMatchObject({ charges: 3 });
});

test('WP-159-AC4 UI-700 UI-920: interface text covers authored variant and setting labels', () => {
  const { 'notifications.json': notification, 'guidance.json': guidance } = english();
  expect(notification).toMatchObject({
    NOTIF_ROUTE_ENDED_WAR_ONE: 'Trade route {origin} to {destination} ended: war with {otherCiv}',
    NOTIF_ROUTE_ENDED_MANY: '{n} trade routes ended',
    NOTIF_GREAT_PERSON_AVAILABLE_PAIR_ONE: '{person} or {person2} can join you',
  });
  expect(guidance).toMatchObject({
    SETTING_LESSONS: 'Tutorial lessons',
    SETTING_ANIM_SPEED_FASTEST: 'Fastest (3x)',
    UI_RESET_LESSONS: 'Reset lessons',
    KEY_CIVILOPEDIA: 'Civilopedia',
  });
});

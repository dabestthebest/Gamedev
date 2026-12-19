import { expect, test } from 'vitest';
import { pediaText } from '#client/state/pediaText.ts';
import { strings } from '#client/state/strings.ts';
import { pediaSearch, pediaSections } from '#client/ui/civilopedia.tsx';
import { uiIds } from '#client/ui/_generated/uiIds.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const rules = loadRuleset();

test('WP-160 UI-900: nullable terrain and feature movement costs are in quarter moves', () => {
  expect(pediaText(rules, strings.PEDIA_CONCEPT_MOVEMENT_AND_TERRAIN!)).toContain(
    'a typical tile costs 1 movement. Add 1 for hills',
  );
  expect(pediaText(rules, strings.PEDIA_CONCEPT_MOVEMENT_AND_TERRAIN!)).toContain('1 for woods');
});

test('WP-160-AC1 AC2 AC6 UI-900 UI-910: covered entries, article references and lesson links', () => {
  const lessons = Object.keys(strings)
    .filter((key) => /^LESSON_.*_TITLE$/.test(key))
    .map((key) => key.slice(7, -6));
  const sections = pediaSections(rules, lessons);
  const ids = new Set(sections.flatMap(({ entries }) => entries.map(({ id }) => id)));
  for (const category of 'ter feat res imp unit promo dist bld won proj nw tech ptree pol bel gp person civ ldr cs era ded diff'.split(
    ' ',
  )) {
    expect(
      rules.order[category]!.filter((id) => !ids.has(id)),
      category,
    ).toEqual([]);
  }
  expect(sections.find(({ id }) => id === 'CONCEPTS')?.entries).toHaveLength(23);
  expect(pediaSearch(sections, '  CULTURE AND POLICIES  ').map(({ id }) => id)).toEqual([
    'CONCEPTS',
  ]);
  for (const [key, value] of Object.entries(strings)) {
    if (value === undefined) continue;
    if (/^LESSON_.*_PEDIA$/.test(key)) expect(ids.has(value), key).toBe(true);
    if (/^LESSON_.*_HIGHLIGHT$/.test(key))
      expect(
        value.split(/\s+/).filter((id) => !(uiIds as readonly string[]).includes(id)),
        key,
      ).toEqual([]);
    if (/^LESSON_.*_STEP_\d$/.test(key))
      expect(value.split(/\s+/).length, key).toBeLessThanOrEqual(60);
    if (/^(PEDIA_CONCEPT_|LESSON_.*_STEP_)/.test(key))
      expect(pediaText(rules, value), key).not.toMatch(/\{[^{}]*\}/);
  }
});

test('WP-160-AC4 AC5 UI-900: resolve numerical kinds without mutating the supplied ruleset', () => {
  const alternate = {
    ...rules,
    constants: { ...rules.constants, TILE: { ...rules.constants.TILE, MOVE_COST_RIVER: -5 } },
    records: {
      ...rules.records,
      'proj.utopia': { ...rules.records['proj.utopia'], baseCost: 4505 },
    },
  };
  const fixture =
    '{projects.proj.utopia.baseCost} {constants.TILE.MOVE_COST_RIVER} {units.unit.builder.charges} {units.unit.builder.missing}';
  const expected = '450.5 −1¼ 3 {units.unit.builder.missing}';
  const before = JSON.stringify(alternate);
  expect(pediaText(alternate, fixture)).toBe(expected);
  expect(pediaText(alternate, fixture)).toBe(expected);
  expect(JSON.stringify(alternate)).toBe(before);
});

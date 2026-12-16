import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { loadRuleset, validateShippedData } from '#tools/validate-data.ts';

function row(input: Record<string, unknown>, file: string, id: string) {
  return (input[file] as { id: string }[]).find((record) => record.id === id)! as Record<
    string,
    unknown
  >;
}

test('WP-171-AC1 ARCH-780 REG-400: shipped text and catalog pass without changing the ruleset', () => {
  expect(validateShippedData().hash).toBe(loadRuleset().hash);
});

test('WP-171-AC1 ARCH-780 REG-400: missing English and catalog messages name the new unit', () => {
  expect(() =>
    validateShippedData((raw) => {
      const units = raw['units.json'] as unknown[];
      units.push({
        ...row(raw, 'units.json', 'unit.warrior'),
        id: 'unit.practice_warrior',
      });
    }),
  ).toThrow(
    [
      'ERROR content data/rules/units.json: unit.practice_warrior: no documented ID row',
      'ERROR authoring data/rules/units.json: unit.practice_warrior: add English key UNIT_PRACTICE_WARRIOR_NAME to data/i18n/en/*.json',
      'ERROR authoring data/rules/units.json: unit.practice_warrior: add English key UNIT_PRACTICE_WARRIOR_DESC to data/i18n/en/*.json',
    ].join('\n'),
  );
});

test('WP-171-AC1 ARCH-780: nested English bundles cannot supply a visible unlock name', () => {
  expect(() =>
    validateShippedData((_, english) => {
      const bundle = english['barbarians.json'] as Record<string, unknown>;
      english['nested/units.json'] = { UNIT_SWORDSMAN_NAME: bundle.UNIT_SWORDSMAN_NAME };
      delete bundle.UNIT_SWORDSMAN_NAME;
    }),
  ).toThrow(
    'ERROR authoring data/rules/units.json: unit.swordsman: add English key UNIT_SWORDSMAN_NAME to data/i18n/en/*.json',
  );
});

test('WP-171-AC1 ARCH-780: only the last top-level English definition supplies an unlock name', () => {
  const duplicateName = { UNIT_SWORDSMAN_NAME: 123 };
  expect(() =>
    validateShippedData((_, english) => {
      english['zz-units.json'] = duplicateName;
    }),
  ).toThrow(
    'ERROR authoring data/rules/units.json: unit.swordsman: set English key UNIT_SWORDSMAN_NAME to nonblank text in data/i18n/en/zz-units.json',
  );
  expect(() =>
    validateShippedData((_, english) => {
      english['00-units.json'] = duplicateName;
    }),
  ).not.toThrow();
});

test('WP-171-AC2 TECH-040 REG-410: name both ends of a missing or inconsistent tech link', () => {
  expect(() =>
    validateShippedData((raw) => {
      const iron = row(raw, 'techs.json', 'tech.iron_working');
      iron.unlocks = (iron.unlocks as string[]).filter((id) => id !== 'unit.swordsman');
    }),
  ).toThrow(
    'ERROR data/rules/units.json /unit.swordsman/tech: add unit.swordsman to tech.iron_working.unlocks in techs.json',
  );
  expect(() =>
    validateShippedData((raw) => {
      row(raw, 'units.json', 'unit.swordsman').tech = 'tech.bronze_working';
    }),
  ).toThrow(
    'ERROR data/rules/units.json /unit.swordsman/tech: tech.bronze_working disagrees with tech.iron_working.unlocks in techs.json',
  );
});

test('WP-171-AC2 TECH-040 REG-410: reject a mistyped unlock without rejecting planned IDs', () => {
  expect(() =>
    validateShippedData((raw) => {
      const iron = row(raw, 'techs.json', 'tech.iron_working');
      iron.unlocks = [...(iron.unlocks as string[]), 'unit.swordsmna'];
    }),
  ).toThrow(
    'ERROR authoring data/rules/techs.json: tech.iron_working: unlocks contains unit.swordsmna; use a documented content ID',
  );
});

test('WP-171-AC3 ARCH-740 ARCH-745: recommend belief tags and name the bundle that needs text', () => {
  expect(() =>
    validateShippedData((raw, english) => {
      delete row(raw, 'beliefs.json', 'bel.earth_spirits').aiTags;
      const beliefs = english['beliefs.json'] as Record<string, unknown>;
      english['other.json'] = { BEL_EARTH_SPIRITS_DESC: beliefs.BEL_EARTH_SPIRITS_DESC };
      delete beliefs.BEL_EARTH_SPIRITS_DESC;
    }),
  ).toThrow(
    [
      'ERROR content data/rules/beliefs.json: bel.earth_spirits: expected aiTags [yields]',
      'ERROR authoring data/rules/beliefs.json: bel.earth_spirits: add English key BEL_EARTH_SPIRITS_DESC to data/i18n/en/beliefs.json',
    ].join('\n'),
  );
});

test('WP-171-AC1 ARCH-745 REG-400: standalone catalog lint ignores unfinished manifest JSON', () => {
  const root = mkdtempSync(join(tmpdir(), 'gamedev-content-'));
  try {
    for (const dir of ['game/tools', 'game/data/rules', 'plan/repo/docs/design'])
      mkdirSync(join(root, dir), { recursive: true });
    const script = join(root, 'game/tools/check-content.ts');
    copyFileSync(new URL('../../tools/check-content.ts', import.meta.url), script);
    writeFileSync(
      join(root, 'plan/repo/docs/design/content-registry.md'),
      '| `unit` | Units | `units.json` | per row |\n',
    );
    writeFileSync(join(root, 'game/data/rules/manifest.json'), '{');
    writeFileSync(join(root, 'game/data/rules/units.json'), '[{"id":"unit.catalog_typo"}]');
    const run = spawnSync(process.execPath, [script, '--partial'], { encoding: 'utf8' });
    expect(run.status).toBe(1);
    expect(run.stderr.trim()).toBe(
      'ERROR content data/rules/units.json: unit.catalog_typo: no documented ID row',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

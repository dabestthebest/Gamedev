import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import improvementsSchema from '#data-schema/improvements.schema.json' with { type: 'json' };
import projectsSchema from '#data-schema/projects.schema.json' with { type: 'json' };
import { loadRuleset } from '#tools/validate-data.ts';

const manifest = JSON.parse(
  readFileSync(new URL('../../data/rules/manifest.json', import.meta.url), 'utf8'),
) as { version: string; files: string[] };

test('WP-053b-AC1 ARCH-170 ARCH-730: registered project and improvement sources load from disk', () => {
  for (const file of ['projects.json', 'improvements.json'])
    expect(manifest.files.filter((entry) => entry === file)).toEqual([file]);
  expect(loadRuleset().version).toBe(manifest.version);
});

test('WP-053b-AC2 ARCH-730: rejects missing files and malformed rows', () => {
  for (const [file, schema, row] of [
    ['projects.json', projectsSchema, { id: 'proj.campus_research_grants', kind: 'district' }],
    ['improvements.json', improvementsSchema, { id: 'imp.farm', domain: 'water' }],
  ] as const) {
    const raw = { 'manifest.json': { version: manifest.version, files: [file] } };
    const schemas = { [file.replace('.json', '.schema.json')]: schema };
    const error = new RegExp('ERROR data/rules/' + file.replace('.', '\\.'));
    expect(() => buildRuleset(raw, schemas)).toThrow(error);
    expect(() => buildRuleset({ ...raw, [file]: [row] }, schemas)).toThrow(error);
  }
});

test('WP-053b-AC3 ARCH-170 ARCH-730: contract precedes content and frozen files match shipped sources', () => {
  const catalog = new URL('../../../plan/repo/docs/workpackages/index.json', import.meta.url);
  const { wps } = JSON.parse(readFileSync(catalog, 'utf8')) as {
    wps: { id: string; deps: string[]; type: string; owns: string[] }[];
  };
  expect(wps.find(({ id }) => id === 'WP-053')?.deps).toContain('WP-053b');
  const contract = wps.find(({ id }) => id === 'WP-053b');
  expect(contract?.type).toBe('contract');
  for (const file of ['manifest.json', 'projects.json', 'improvements.json']) {
    expect(contract?.owns).toContain('data/rules/' + file);
    expect(readFileSync(new URL('../fixtures/ruleset/' + file, import.meta.url))).toEqual(
      readFileSync(new URL('../../data/rules/' + file, import.meta.url)),
    );
  }
});

import { readdirSync, readFileSync } from 'node:fs';
import { filesUnder } from './check-imports.ts';
import { testTitles } from './guard.ts';

const game = new URL('../', import.meta.url);
const docs = new URL('../../plan/repo/docs/', import.meta.url);
const files = [
  'architecture.md',
  ...readdirSync(new URL('design/', docs))
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => 'design/' + file),
];
const titles = filesUnder(new URL('tests/', game))
  .filter((file) => /^tests\/(?:acceptance\/.*\.test\.ts|e2e\/.*\.spec\.ts)$/.test(file))
  .flatMap((file) => testTitles(file, readFileSync(new URL(file, game), 'utf8')));
let covered = 0;
let total = 0;
for (const file of files) {
  const text = readFileSync(new URL(file, docs), 'utf8');
  const prefix = /^# [^\n]*\(([A-Z]+)\)\s*$/m.exec(text)?.[1];
  const sectionStart = text.search(/^## 9(?:\.| )/m);
  const section = sectionStart < 0 ? '' : text.slice(sectionStart).split(/\n## /, 1)[0];
  if (!prefix || !section) continue;
  for (const scenario of section.matchAll(/^(?:\*\*T(\d+)\b|(\d+)\. \*\*)/gm)) {
    const id = prefix + '-T' + (scenario[1] ?? scenario[2]);
    const matches = titles.filter((title) =>
      title.split(/\s+/).some((word) => word === id || word === id + ':'),
    );
    console.log(id + ': ' + (matches.join('; ') || 'uncovered'));
    total++;
    if (matches.length) covered++;
  }
}
console.log('Scenario coverage: ' + covered + '/' + total);

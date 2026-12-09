import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { matchesGlob } from 'node:path';
import ts from 'typescript';
import { filesUnder } from './check-imports.ts';

const game = new URL('../', import.meta.url);
const repo = new URL('../', game);
const plan = new URL('plan/repo/docs/workpackages/', repo);
const protectedFile = /^tests\/(?:acceptance\/|golden\/|e2e\/__screenshots__\/|fixtures\/saves\/)/;
const hotspot =
  /^(?:package(?:-lock)?\.json$|\.nvmrc$|tsconfig.*\.json$|(?:vite|vitest|playwright|eslint)\.config\.|\.prettierrc\.json$|\.gitattributes$|\.editorconfig$|tools\/(?:gen\.ts|guard\.ts|check-imports\.ts|import-dag\.json)$|docs\/(?:architecture\.md|workpackages\/index\.json)$|(?:AGENTS|REVIEW)\.md$|\.github\/|src\/core\/|src\/data\/(?:types|build|convert)\.ts$|data\/(?:schema\/|rules\/manifest\.json$)|src\/rules\/(?:state\/|engine\/|api\.ts$|effects\/(?:types|collect|apply)\.ts$|turn\/order\.ts$|[^/]+\/(?:slice|commands|events)\.ts$)|src\/host\/(?:types|workerProtocol)\.ts$|src\/client\/(?:state\/signals|debug\/gameApi)\.ts$|tests\/support\/(?:makeState|testRuleset)\.ts$)/;
const banned = new RegExp(
  [
    '\\bTO' + 'DO\\b',
    '\\bFIX' + 'ME\\b',
    '\\bst' + 'ub\\b',
    'not im' + 'plemented',
    '\\.(?:sk' + 'ip|on' + 'ly)\\b',
    '\\btest\\.to' + 'do\\b',
  ].join('|'),
  'i',
);

export interface Change {
  path: string;
  addedFile: boolean;
  addedLines: string[];
  lineCount: number;
  dependenciesChanged?: boolean;
}

interface Package {
  id: string;
  slug: string;
  type: string;
  owns: string[];
}

export function testTitles(file: string, source: string): string[] {
  const titles: string[] = [];
  function visit(node: ts.Node) {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      /^(test|it)$/.test(node.expression.text)
    ) {
      const argument = node.arguments[0];
      if (argument && ts.isStringLiteralLike(argument)) titles.push(argument.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true));
  return titles;
}

function logicalPath(path: string): string {
  if (path.startsWith('game/')) return path.slice(5);
  if (path.startsWith('plan/repo/docs/')) return path.slice(10);
  return path;
}

export function validatePackage(
  pkg: Package,
  changes: Change[],
  criteria: string[],
  titles: string[],
  approved: boolean,
): string[] {
  const errors: string[] = [];
  const add = (reason: string) => errors.push('ERROR guard: ' + reason);
  let lines = 0;
  for (const change of changes) {
    const path = logicalPath(change.path);
    const ownsRulesetManifest =
      pkg.type === 'content' && path === 'data/rules/manifest.json' && pkg.owns.includes(path);
    if (!pkg.owns.some((pattern) => matchesGlob(path, pattern)))
      add(path + ' is not owned by ' + pkg.id);
    if (!change.addedFile && protectedFile.test(path) && !approved)
      add(path + ' requires test-change-approved');
    if (
      hotspot.test(path) &&
      pkg.type !== 'contract' &&
      !ownsRulesetManifest &&
      !(change.addedFile && path.startsWith('data/schema/effects/'))
    )
      add(path + ' is a contract hotspot');
    if (/^(src|tools|tests)\//.test(path) && change.addedLines.some((line) => banned.test(line)))
      add(path + ' adds forbidden unfinished or focused-test text');
    if (
      !/^(data\/|tests\/|public\/assets\/)|(?:^|\/)_generated\//.test(path) &&
      path !== 'package-lock.json'
    )
      lines += change.lineCount;
    if (
      change.dependenciesChanged &&
      !changes.some((item) => item.addedFile && /^docs\/adr\/.+\.md$/.test(logicalPath(item.path)))
    )
      add('dependency changes require a new ADR');
  }
  if (lines > 600) add('changed-line count ' + lines + ' exceeds 600');
  for (const criterion of criteria) {
    if (
      !titles.some((title) =>
        title.split(/\s+/).some((word) => word.replace(/:$/, '') === criterion),
      )
    )
      add('no test title for ' + criterion);
  }
  return errors;
}

function git(...args: string[]): string {
  return execFileSync('git', args, {
    cwd: fileURLToPath(repo),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
}

function dependencyFields(text: string): string {
  const manifest = text ? JSON.parse(text) : {};
  return JSON.stringify([
    manifest.dependencies,
    manifest.devDependencies,
    manifest.optionalDependencies,
    manifest.peerDependencies,
  ]);
}

function changesSince(base: string): Change[] {
  const statuses = git('diff', '--no-renames', '--name-status', '-z', base, 'HEAD').split('\0');
  const changes: Change[] = [];
  for (let i = 0; i + 1 < statuses.length; i += 2) {
    const status = statuses[i];
    const path = statuses[i + 1];
    if (!status || !path) break;
    const lines = git(
      'diff',
      '--no-renames',
      '--no-ext-diff',
      '--unified=0',
      base,
      'HEAD',
      '--',
      path,
    ).split('\n');
    const firstHunk = lines.findIndex((line) => line.startsWith('@@'));
    const changed =
      firstHunk < 0 ? [] : lines.slice(firstHunk + 1).filter((line) => /^[+-]/.test(line));
    changes.push({
      path,
      addedFile: status === 'A',
      addedLines: changed.filter((line) => line.startsWith('+')).map((line) => line.slice(1)),
      lineCount: changed.length,
      dependenciesChanged:
        path === 'game/package.json' &&
        dependencyFields(status === 'A' ? '' : git('show', base + ':' + path)) !==
          dependencyFields(status === 'D' ? '' : git('show', 'HEAD:' + path)),
    });
  }
  return changes;
}

function main() {
  const branch = process.env.GITHUB_HEAD_REF || git('branch', '--show-current').trim();
  const match = /^wp\/(WP-\d{3}[a-z]?)-([a-z0-9-]+)$/.exec(branch);
  if (!match) throw new Error('expected a work-package branch (wp/WP-NNN-slug), got ' + branch);
  const catalog = JSON.parse(readFileSync(new URL('index.json', plan), 'utf8')) as {
    wps: Package[];
  };
  const pkg = catalog.wps.find(({ id, slug }) => id === match[1] && slug === match[2]);
  if (!pkg) throw new Error('unknown work package: ' + branch);
  const brief = readFileSync(new URL(pkg.id + '-' + pkg.slug + '.md', plan), 'utf8');
  const criteria = [...brief.matchAll(/^\d+\. \*\*(WP-\d{3}[a-z]?-AC\d+)\b/gm)].map(
    (item) => item[1] ?? '',
  );
  const titles = filesUnder(new URL('tests/', game))
    .filter((file) =>
      /^(?:tests\/(?:unit|property|acceptance|determinism|golden)\/.*\.test\.ts|tests\/e2e\/.*\.spec\.ts)$/.test(
        file,
      ),
    )
    .flatMap((file) => testTitles(file, readFileSync(new URL(file, game), 'utf8')));
  const base = git('merge-base', process.env.GAMEDEV_GUARD_BASE || 'origin/main', 'HEAD').trim();
  const labels = JSON.parse(process.env.GAMEDEV_PR_LABELS || '[]') as string[];
  const approved = labels.includes('test-change-approved');
  const errors = validatePackage(pkg, changesSince(base), criteria, titles, approved);
  for (const error of errors) console.error(error);
  if (errors.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error('ERROR guard: ' + (error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  }
}

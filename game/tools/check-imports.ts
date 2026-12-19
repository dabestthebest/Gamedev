import { readdirSync, readFileSync } from 'node:fs';
import { posix, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const dag = JSON.parse(
  readFileSync(new URL('./import-dag.json', import.meta.url), 'utf8'),
) as Record<string, string[]>;
const contract = /\/(?:slice|commands|events)\.ts$/;

export function filesUnder(dir: URL): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map(
      (entry) =>
        relative(fileURLToPath(root), entry.parentPath).split(sep).join('/') + '/' + entry.name,
    )
    .sort();
}

function moduleOf(path: string): string {
  const [, area, part] = path.split('/');
  if (!path.startsWith('src/')) return path.split('/')[0] ?? '';
  if (area === 'rules')
    return /^(api\.ts|create\.ts|setup\.ts|_generated)$/.test(part ?? '')
      ? 'rules/api'
      : 'rules/' + part;
  if (area === 'client') return 'client/' + (part === 'main.tsx' ? 'boot' : part);
  return area ?? '';
}

function edgeAllowed(
  file: string,
  from: string,
  target: string,
  to: string,
  typeOnly: boolean,
): boolean {
  if (file.startsWith('tests/e2e/')) return typeOnly || target.startsWith('tests/support/');
  if (from === to) return true;
  if (file === 'tools/gen.ts' && target === 'src/rules/turn/order.ts') return true;
  if (file === 'tools/golden.ts' && target === 'tests/support/ruleset.ts') return true;
  if (
    target === 'tests/support/makeState.ts' &&
    (file === 'tools/fixtures.ts' || file.startsWith('tools/fixtures/recipes/'))
  )
    return true;
  if (file.startsWith('tests/unit/client/') && to.startsWith('client/')) return true;
  if (
    from === 'ai' &&
    to.startsWith('rules/') &&
    ((typeOnly && contract.test(target)) || target.endsWith('/selectors.ts'))
  )
    return true;
  if (from === 'host' && to === 'ai') return target === 'src/ai/plan.ts';
  if (
    from.startsWith('rules/') &&
    to.startsWith('rules/') &&
    typeOnly &&
    (contract.test(target) ||
      target === 'src/rules/_generated/registry.ts' ||
      target === 'src/rules/effects/types.ts')
  )
    return true;
  const order = dag.systems ?? [];
  const fromOrder = order.indexOf(from.slice(6));
  const toOrder = order.indexOf(to.slice(6));
  if (from.startsWith('rules/') && to.startsWith('rules/') && fromOrder >= 0 && toOrder >= 0)
    return toOrder < fromOrder;
  const allowed =
    dag[from] ?? (from.startsWith('rules/') && fromOrder >= 0 ? dag['rules/*'] : []) ?? [];
  return allowed.includes('*') || allowed.includes(to) || allowed.includes(to.split('/')[0] ?? '');
}

export function checkImports(file: string, source: string): string[] {
  const from = moduleOf(file);
  const errors: string[] = [];
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  function check(specifier: string, typeOnly: boolean) {
    if (!specifier.startsWith('#') && !specifier.startsWith('.')) return;
    const target = specifier.startsWith('.')
      ? posix.normalize(posix.join(posix.dirname(file), specifier))
      : specifier
          .replace(/^#data-schema\//, 'src/data/schema/')
          .replace(/^#(core|data|rules|ai|host|client)\//, 'src/$1/')
          .replace(/^#/, '');
    const to = moduleOf(target);
    if (from === 'tests' && /^(vite|vitest|playwright)\.config\.ts$/.test(target)) return;
    const error = 'ERROR ' + file + ': ';
    if (!edgeAllowed(file, from, target, to, typeOnly)) {
      const order = (module: string) => ((dag.systems ?? []).indexOf(module.slice(6)) + 1) * 10;
      const display = (module: string) =>
        module.startsWith('rules/') && order(module) > 0
          ? module + ' (' + order(module) + ')'
          : module;
      errors.push(
        error +
          (from.startsWith('rules/') && !to.startsWith('rules/') ? 'rules' : display(from)) +
          ' may not import ' +
          display(to),
      );
    } else if (specifier.startsWith('.') && from !== to) {
      errors.push(error + 'relative import leaves ' + from + ': ' + specifier);
    } else if (!/\.(?:ts|tsx|json|js)$/.test(specifier)) {
      errors.push(error + 'internal import requires an explicit extension: ' + specifier);
    }
  }
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const specifier = node.moduleSpecifier;
      if (specifier && ts.isStringLiteral(specifier)) {
        check(
          specifier.text,
          ts.isImportDeclaration(node) ? node.importClause?.isTypeOnly === true : node.isTypeOnly,
        );
      }
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      check(node.argument.literal.text, true);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const specifier = node.arguments[0];
      if (specifier && ts.isStringLiteralLike(specifier)) check(specifier.text, false);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = ['src/', 'tools/', 'tests/'].flatMap((dir) =>
    filesUnder(new URL(dir, root))
      .filter((file) => /\.[jt]sx?$/.test(file))
      .flatMap((file) => checkImports(file, readFileSync(new URL(file, root), 'utf8'))),
  );
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  }
}

import tseslint from 'typescript-eslint';

const deterministic = ['core', 'data', 'rules', 'ai'].map((name) => `src/${name}/**/*.{ts,tsx}`);
const restrictedTestMethods = ['only', 'skip', 'todo', 'fails'].flatMap((method) =>
  ['property.name', 'property.value'].map((property) => ({
    selector: `MemberExpression[object.name=/^(test|it|describe)$/][${property}="${method}"]`,
    message: 'Run the entire test suite without focus or exclusion.',
  })),
);

export default tseslint.config(
  { ignores: ['dist/**', 'dist-e2e/**', 'coverage/**', '**/_generated/**'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-warning-comments': [
        'error',
        { terms: ['todo', 'fixme', 'xxx', 'hack'], location: 'anywhere' },
      ],
    },
  },
  {
    files: deterministic,
    rules: {
      'no-restricted-imports': ['error', { patterns: ['#client/*', '#host/*'] }],
      'no-restricted-properties': [
        'error',
        ...'random pow exp expm1 log log1p log2 log10 sqrt cbrt hypot sin cos tan asin acos atan atan2 sinh cosh tanh asinh acosh atanh fround'
          .split(' ')
          .map((property) => ({ object: 'Math', property })),
        { property: 'localeCompare' },
      ],
      'no-restricted-globals': [
        'error',
        ...'Date performance crypto Intl setTimeout setInterval queueMicrotask requestAnimationFrame window document navigator localStorage indexedDB fetch console'.split(
          ' ',
        ),
      ],
      'no-restricted-syntax': [
        'error',
        'BinaryExpression[operator="**"]',
        'AssignmentExpression[operator="**="]',
        'ForInStatement',
        ':function[async=true]',
      ],
    },
  },
  {
    files: deterministic.slice(0, 3),
    rules: { 'no-restricted-imports': ['error', { patterns: ['#client/*', '#host/*', '#ai/*'] }] },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...restrictedTestMethods] },
  },
);

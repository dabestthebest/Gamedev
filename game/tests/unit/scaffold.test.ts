import { expect, test } from 'vitest';

test('ARCH-040: Node resolves explicit TypeScript extensions through package imports', () => {
  expect(import.meta.resolve('#core/json.ts')).toBe(
    new URL('../../src/core/json.ts', import.meta.url).href,
  );
});

import { expect, test } from 'vitest';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-160-AC6 UI-900: published project and technology records retain the Civilopedia links', () => {
  const rules = loadRuleset();
  expect(rules.records['tech.writing']?.unlocks).toContain('dist.campus');
  expect(rules.records['proj.utopia']?.requiresPolicies).toBe(20);
});

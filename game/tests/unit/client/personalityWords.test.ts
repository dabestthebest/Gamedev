import { expect, test } from 'vitest';
import { personalityWords } from '#client/ui/empireContent.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-153-AC5 CIV-970: personality words use authored traits and include both moderate boundaries', () => {
  const rules = loadRuleset();
  const words = (id: string) =>
    Object.fromEntries(personalityWords(rules, id).map(({ trait, word }) => [trait, word]));
  expect(words('ldr.montezuma')).toEqual({
    expansion: 'High',
    aggression: 'High',
    science: 'Low',
    builder: 'Moderate',
    loyalty: 'Low',
  });
  expect(words('ldr.victoria').science).toBe('Moderate');
  expect(words('ldr.seondeok').science).toBe('High');
  expect(words('ldr.trajan').loyalty).toBe('Moderate');
});

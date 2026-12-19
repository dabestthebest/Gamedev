import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-160-AC6 UI-900: published project and technology records retain the Civilopedia links', () => {
  const rules = loadRuleset();
  expect(rules.records['tech.writing']?.unlocks).toContain('dist.campus');
  expect(rules.records['proj.utopia']?.requiresPolicies).toBe(20);
});

test('WP-160-AC3 UI-940: text and each published lens ramp contrast against both panel modes', () => {
  const css = readFileSync(new URL('../../src/client/ui/theme.css', import.meta.url), 'utf8');
  const lens = readFileSync(new URL('../../src/client/ui/mapLenses.tsx', import.meta.url), 'utf8');
  const hex = (s: string) => [...s.matchAll(/#[0-9a-f]{6}\b/gi)].map(([value]) => value);
  const token = (name: string) =>
    [...css.matchAll(new RegExp('--' + name + ': (#[0-9a-f]+);', 'gi'))].map((match) => match[1]!);
  const luminance = (value: string) => {
    const full = value.length === 4 ? value.replace(/([^#])/g, '$1$1') : value;
    return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const s = parseInt(full.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return sum + weight * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
    }, 0);
  };
  const ratio = (a: string, b: string) => {
    const pair = [luminance(a), luminance(b)];
    return (Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05);
  };
  const ramps = hex(lens.split('const ramps = {')[1]!.split('} as const')[0]!);
  expect(ramps).toHaveLength(12);
  const states = ['positive', 'negative', 'warning', 'info', 'active', 'done', 'gold'].flatMap(
    token,
  );
  expect(states).toHaveLength(8);
  for (const [i, panel] of token('panel').entries()) {
    expect(ratio(token('text')[i]!, panel)).toBeGreaterThanOrEqual(i ? 7 : 4.5);
    expect(ratio(token('text-dim')[i]!, panel)).toBeGreaterThanOrEqual(i ? 7 : 4.5);
    for (const colour of [...ramps, ...states])
      expect(ratio(colour, panel), colour).toBeGreaterThanOrEqual(3);
  }
});

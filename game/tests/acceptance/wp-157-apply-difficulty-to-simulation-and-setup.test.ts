import { expect, test } from 'vitest';
import { difficultyRow } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-157-AC1 WP-157-AC2 WP-157-AC6 VIC-150 VIC-160 VIC-170: the game selects one authored row and generates its effects', () => {
  const { state, ctx } = makeState(['g.g.'], { rules: loadRuleset() });
  const classes = [
    'unitLand',
    'unitNaval',
    'unitCivilian',
    'unitReligious',
    'building',
    'district',
    'project',
    'repair',
  ];
  for (const [level, pct, strength] of [
    ['diff.chieftain', -20, 7],
    ['diff.prince', 0, 5],
    ['diff.king', 15, 2],
    ['diff.emperor', 30, 0],
  ] as const) {
    state.meta.setup.difficulty = level;
    const row = difficultyRow(state, ctx);
    expect(row).toBe(ctx.rules.records[level]);
    expect(row.effects).toEqual([
      ...(pct
        ? [
            ...(pct < 0 ? [...classes, 'wonder'] : classes).map((itemClass) => ({
              kind: 'production.pct',
              scope: 'allCities',
              params: { class: itemClass, pct },
              when: [{ kind: 'owner.controller', params: { is: 'ai' } }],
            })),
            ...['science', 'culture', 'faith', 'gold'].map((yieldKind) => ({
              kind: 'yield.pct',
              scope: 'allCities',
              params: { yield: yieldKind, pct },
              when: [{ kind: 'owner.controller', params: { is: 'ai' } }],
            })),
            {
              kind: 'growth.pct',
              scope: 'allCities',
              params: { pct },
              when: [{ kind: 'owner.controller', params: { is: 'ai' } }],
            },
            {
              kind: 'influence.pct',
              scope: 'civ',
              params: { pct },
              when: [{ kind: 'owner.controller', params: { is: 'ai' } }],
            },
          ]
        : []),
      ...(strength
        ? [
            {
              kind: 'combat.strength',
              scope: 'civ',
              params: { amount: strength },
              when: [
                { kind: 'owner.controller', params: { is: 'human' } },
                { kind: 'combat.opponentOwner', params: { is: 'barbarian' } },
              ],
            },
          ]
        : []),
    ]);
    expect(
      ctx
        .providedEffects?.(state, ctx, { kind: 'civ', civ: 0 })
        .some(({ source }) => source.kind === 'difficulty'),
    ).toBe(false);
  }
});

test('WP-157-AC5 VIC-150: authored rows reject supplied effects', () => {
  expect(() =>
    loadRuleset((raw) =>
      Object.assign((raw['difficulties.json'] as unknown[])[0]!, { effects: [] }),
    ),
  ).toThrow(/difficulties\.json \/0: must NOT have additional properties/);
});

import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';

test('WP-043-AC2 WP-043-AC5 ARCH-470: the shared effect envelope validates and resolves condition references', () => {
  const effect = {
    kind: 'yield.flat',
    scope: 'thisCity',
    params: { yield: 'food', amount: 1.2 },
    when: [{ kind: 'cityHasBuilding', params: { building: 'bld.palace' } }],
  };
  const load = (value: unknown) =>
    buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: ['buildings.json'] },
        'buildings.json': [{ id: 'bld.palace', effects: [value] }],
      },
      {
        'buildings.schema.json': {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { $ref: 'common.schema.json#/$defs/id' },
              effects: { type: 'array', items: { $ref: 'effect.schema.json' } },
            },
          },
        },
      },
    );
  expect(load(effect).records['bld.palace']?.effects).toEqual([
    { ...effect, params: { yield: 'food', amount: 12 } },
  ]);
  expect(() => load({ ...effect, scope: 'invalid' })).toThrow('/effects/0/scope');
  expect(() => load({ ...effect, extra: true })).toThrow('must NOT have additional properties');
  expect(() =>
    load({
      ...effect,
      when: [{ kind: 'cityHasBuilding', params: { building: 'bld.missing' } }],
    }),
  ).toThrow('/effects/0/when/0/params/building');
});

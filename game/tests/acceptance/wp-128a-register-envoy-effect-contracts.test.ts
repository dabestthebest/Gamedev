import Ajv2020 from 'ajv/dist/2020.js';
import { expect, test } from 'vitest';
import effectSchema from '#data/_generated/effect-schema.ts';
import common from '#data-schema/common.schema.json' with { type: 'json' };
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';

test('WP-128a-AC1 WP-128a-AC2 WP-128a-AC3 ARCH-170 ARCH-470: whole envoy counts and fixed-point effect arithmetic', () => {
  const ajv = new Ajv2020({ strict: false });
  ajv.addSchema(common);
  const validate = ajv.compile(effectSchema);
  const grant = (count: number) => ({
    kind: 'grant',
    scope: 'civ',
    params: { what: 'envoys', count },
    when: [],
  });
  expect(validate(grant(2))).toBe(true);
  expect(validate(grant(1.5))).toBe(false);
  expect(validate(grant(0))).toBe(false);
  expect(effectAppliers['influence.pct'](31, 50)).toBe(15);
  expect(effectAppliers['yield.perCityState'](10, 3)).toBe(30);
});

test('WP-128a-AC4 ARCH-470 CS-300 CS-420: flat influence and production classes', () => {
  expect(effectAppliers['influence.flat'](2)).toBe(20);
  expect(conditionEvaluators['city.producing'](['unitLand', 'unitNaval'], 'unitNaval')).toBe(true);
  expect(conditionEvaluators['city.producing'](['unitLand', 'unitNaval'], 'unitCivilian')).toBe(
    false,
  );
});

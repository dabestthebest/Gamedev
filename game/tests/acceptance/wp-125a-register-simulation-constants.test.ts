import { expect, test } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const authored = loadRuleset();
test('WP-125a-AC1 ARCH-760: authored rules expose the planned simulation constants', () => {
  expect(authored.constants.TEST).toEqual({
    SIM_MAX_TURNS_DEFAULT: 350,
    SIM_SMOKE_TIMEOUT_S: 600,
    SIM_NIGHTLY_SHARDS: 8,
    IDLE_SETTLER_TURNS: 10,
  });
});

test('WP-125a-AC2 WP-125a-AC3 ARCH-760: frozen rules expose the pinned simulation constants', () => {
  expect(testRuleset().constants.TEST).toEqual({
    SIM_MAX_TURNS_DEFAULT: 350,
    SIM_SMOKE_TIMEOUT_S: 600,
    SIM_NIGHTLY_SHARDS: 8,
    IDLE_SETTLER_TURNS: 10,
  });
});

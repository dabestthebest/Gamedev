import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import schema from '#data-schema/ai-profiles.schema.json' with { type: 'json' };
import { buildRuleset } from '#data/ruleset.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-122a-AC1 ARCH-170 AI-100 AI-110 AI-115: load canonical leader profiles', () => {
  const shipped = loadRuleset();
  const frozen = testRuleset();
  const leaders = [
    'ldr.montezuma',
    'ldr.seondeok',
    'ldr.pericles',
    'ldr.victoria',
    'ldr.saladin',
    'ldr.trajan',
  ];
  expect(shipped.records['ldr.seondeok']).toMatchObject({ id: 'ldr.seondeok', civ: 'civ.korea' });
  expect(shipped.order.ldr).toEqual(leaders);
  expect(frozen.records['ldr.seondeok']).toBeUndefined();
  expect(frozen.order.ldr).toBeUndefined();
  for (const rules of [shipped, frozen]) {
    expect(Object.keys(rules.aiProfiles!.leaders)).toEqual(leaders);
    expect(rules.aiProfiles!.leaders['ldr.seondeok']).toEqual({
      civ: 'civ.korea',
      aiPersonality: { expansion: 95, aggression: 80, science: 130, builder: 110, loyalty: 115 },
      focusPref: { domination: 70, science: 140, culture: 90 },
    });
  }
});

test('WP-122a-AC2 ARCH-170 AI-130 AI-180 AI-440 AI-450 AI-470: retain canonical tuning units', () => {
  const frozen = testRuleset();
  expect(frozen.constants.AIPLANNING).toMatchObject({
    FOCUS_SWITCH_MARGIN: 25,
    CULTURE_W_FAITH: 80,
    SCIENCE_PREP_VALUE: 20,
    THREAT_RADIUS: 3,
    THREAT_RATIO: 50,
    DEFEND_RATIO: 75,
    WAR_PLAN_TURNS: 10,
    RAZE_LOYALTY_CHANGE: -5,
  });
  expect(frozen.records['diff.emperor']).toBeUndefined();
  expect(frozen.order.diff).toBeUndefined();
  expect(frozen.aiProfiles!.difficulties['diff.emperor']).toEqual({
    warGraceTurn: 10,
    aiWarMotivation: 0,
    victoryDenialMax: 3,
    aiEnvoyKeep: 1,
    ratioHumanDivisorPct: 148,
  });
});

test('WP-122a-AC3 ARCH-170: reject out-of-range or nonintegral data', () => {
  type RawProfiles = NonNullable<ReturnType<typeof buildRuleset>['aiProfiles']>;
  function build(edit: (data: RawProfiles) => unknown) {
    const data = JSON.parse(
      readFileSync(new URL('../../data/rules/ai-profiles.json', import.meta.url), 'utf8'),
    ) as RawProfiles;
    edit(data);
    return buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: ['ai-profiles.json'] },
        'ai-profiles.json': data,
      },
      { 'ai-profiles.schema.json': schema },
    );
  }
  expect(() =>
    build((data) => Object.assign(data.leaders['ldr.seondeok']!.aiPersonality, { aggression: 69 })),
  ).toThrow(/\/aiPersonality\/aggression/);
  expect(() =>
    build((data) => Object.assign(data.leaders['ldr.seondeok']!.focusPref, { science: 140.5 })),
  ).toThrow(/\/focusPref\/science/);
  expect(() =>
    build((data) => Object.assign(data.difficulties['diff.prince']!, { ratioHumanDivisorPct: 0 })),
  ).toThrow(/\/ratioHumanDivisorPct/);
  expect(() =>
    build((data) => {
      const difficulties = data.difficulties as Record<string, unknown>;
      difficulties['diff.prnce'] = difficulties['diff.prince'];
      delete difficulties['diff.prince'];
    }),
  ).toThrow(/diff\.prince/);
  expect(() =>
    build((data) => delete (data.leaders as Record<string, unknown>)['ldr.seondeok']),
  ).toThrow(/ldr\.seondeok/);
});

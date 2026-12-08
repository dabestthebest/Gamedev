import { expect, expectTypeOf, test } from 'vitest';
import { canonicalJson } from '#core/hash.ts';
import type { DiplomacyCommand, ProposalTerms } from '#rules/diplomacy/commands.ts';
import type { EngineEvent } from '#rules/engine/events.ts';
import type { VictoryEvent } from '#rules/victory/events.ts';

test('WP-041-AC1 WP-041-AC2 WP-041-AC3 WP-041-AC4 WP-041-AC6: diplomacy terms retain their JSON discriminants', () => {
  const terms = { kind: 'jointWar', target: 2, give: [] } satisfies ProposalTerms;
  const command = { type: 'Propose', civ: 0, to: 1, terms } satisfies DiplomacyCommand;
  expect(canonicalJson(command)).toBe(canonicalJson({ ...command, terms: { ...terms } }));
  expectTypeOf<{ type: 'MakeTreaty'; civ: 0; to: 1 }>().not.toExtend<DiplomacyCommand>();
  expectTypeOf<{ kind: 'jointWar'; give: [] }>().not.toExtend<ProposalTerms>();
});

test('WP-041-AC5: retirement has a null victory type without erasing the event discriminant', () => {
  const event = {
    type: 'GameEnded',
    seq: 1,
    turn: 2,
    seenBy: [0],
    winner: null,
    victoryType: null,
    humanResult: 'retired',
  } satisfies VictoryEvent;
  expect(JSON.parse(canonicalJson(event))).toEqual(event);
  expectTypeOf<Extract<EngineEvent, { type: 'EffectGranted' }>['target']>().not.toExtend<number>();
  expectTypeOf<
    Extract<VictoryEvent, { type: 'VictoryAchieved' }>['victoryType']
  >().not.toExtend<null>();
});

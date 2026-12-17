import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-151-AC4 CIV-230 CIV-240: an Eagle Warrior defending against an escorted attacker spawns its captive on its own tile', () => {
  const { state, ctx, units, tiles } = makeState(['gAgE'], {
    rules: loadRuleset(),
    civs: [{ civType: 'civ.rome', human: true }, { civType: 'civ.aztec' }],
    units: {
      A: [
        { owner: 0, type: 'unit.warrior', hp: 1 },
        { owner: 0, type: 'unit.builder' },
      ],
      E: { owner: 1, type: 'unit.eagle_warrior' },
    },
  });
  addPair(state, pairKey(0, 1)).status = 'war';
  const result = applyCommand(
    state,
    { type: 'MeleeAttack', civ: 0, unit: units.A!, target: tiles.E! },
    ctx,
  );
  if (!result.ok) throw new Error(result.reason);
  expect(result.events.filter(({ type }) => type === 'CombatResolved')).toMatchObject([
    { attacker: { killed: true }, defender: { killed: false } },
  ]);
  expect(result.events.filter(({ type }) => type === 'UnitCreated')).toMatchObject([
    { owner: 1, unitType: 'unit.builder', tile: tiles.E, cause: 'ability' },
  ]);
  expect(Object.values(state.units).filter(({ type }) => type === 'unit.builder')).toMatchObject([
    { owner: 0, tile: tiles.A },
    { owner: 1, tile: tiles.E, charges: 2 },
  ]);
  expectInvariants(state, ctx);
});

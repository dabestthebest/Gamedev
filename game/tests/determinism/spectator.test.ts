import { describe, expect, test } from 'vitest';
import { decodeSave, encodeSave } from '#host/persistence/codec.ts';
import { createContext, createGame, hashState, rebuildVisibility } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { playRounds } from '#tools/lib/drive.ts';
import { simulationSetup } from '#tools/sim/setup.ts';

const DET_ROUNDS = 60;
const DET_SAVE_ROUND = 30;
const rules = testRuleset();
const context = () => createContext(rules, { checkInvariants: true, allowDebug: false });

const fixtures = [
  { seed: 'det-1', size: 'small', type: 'continents', civs: 2 },
  { seed: 'det-2', size: 'medium', type: 'pangaea', civs: 4 },
  { seed: 'arch-t3', size: 'small', type: 'continents', civs: 2 },
] as const;

for (const options of fixtures) {
  describe(options.seed, () => {
    test('WP-161-AC1 WP-161-AC2 WP-161-AC3 WP-161-AC5 ARCH-640 TEST-300 T3: per-round hashes repeat and resume', async () => {
      const setup = { ...simulationSetup(rules, options, 0), seed: options.seed };
      async function run(resume: boolean) {
        const ctx = context();
        const { state } = createGame(setup, ctx);
        const hashes: string[] = [];
        const onRound = (current: Readonly<typeof state>) => {
          hashes.push(hashState(current));
        };
        await playRounds(state, ctx, {
          rounds: resume ? DET_SAVE_ROUND : DET_ROUNDS,
          checkRound: true,
          onRound,
        });
        if (resume) {
          expect(hashes).toHaveLength(DET_SAVE_ROUND);
          const bytes = await encodeSave({
            format: 'game4x-save',
            schemaVersion: state.meta.schemaVersion,
            rulesetVersion: rules.version,
            rulesetHash: rules.hash,
            name: 'Determinism checkpoint',
            gameId: setup.seed,
            buildId: 'test',
            playSeconds: 0,
            savedAt: '2026-01-01T00:00:00.000Z',
            state,
          });
          const { state: restored } = await decodeSave(bytes, rules);
          expect(hashState(restored)).toBe(hashState(state));
          const fresh = context();
          rebuildVisibility(restored, fresh);
          await playRounds(restored, fresh, {
            rounds: DET_ROUNDS - DET_SAVE_ROUND,
            checkRound: true,
            onRound,
          });
        }
        expect(hashes).toHaveLength(DET_ROUNDS);
        return hashes;
      }
      const baseline = await run(false);
      expect(await run(false)).toEqual(baseline);
      expect(await run(true)).toEqual(baseline);
      if (process.env.DETERMINISM_TRACE === '1')
        console.log(`determinism-hashes ${options.seed} ${baseline.join(' ')}`);
    }, 1_800_000);
  });
}

# Playtest checkpoint report

Write one report as `docs/playtest/<ID>.md`. Use the required items and severity limit for that checkpoint in [testing and balance, Table 3.12](../design/testing-balance.md#312-human-checkpoint-checklists).

- Date, build ID and tester:
- Setup, seed and wall time:
- Required items: one pass/fail and a note per item.
- Bugs: reproduction, severity and follow-up issue or work package for each S1/S2.
- Evidence: attached saves and `__game.exportCommandLog()` output.
- Verdict: pass only if all required items pass, S1 count is zero and S2 count meets the checkpoint's limit. Repeat a failed checkpoint after fixes merge.

S1 is a crash, softlock, lost save, wrong victory or elimination, or an AI phase exceeding `S1_AI_PHASE_S`. S2 is a rule deviation, misleading or missing number or tooltip, or a screen unusable at 1280 × 720. S3 is a minor issue with a workaround; S4 is cosmetic.

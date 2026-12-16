# 0016 — Separate shipped balance approval from mechanics fixtures

**Status:** Accepted (WP-172)

**Context.** Requiring the frozen fixture bytes and calibration hash to match the latest shipped rules forced mechanics baseline changes for unrelated balance edits.

**Decision.** Keep the TEST-100 fixture byte hash and calibration ruleset hash on the archived baseline. Check live rules against schemas and references, and compare one TEST-140 snapshot of canonical file hashes and authored constant values in `check:fast`. Regenerate the shipped snapshot with `npm run golden:update -- --only ruleset`; refresh fixtures only when a work package intentionally changes the mechanics baseline.

**Consequences.** An ordinary tuning edit changes shipped data and its review snapshot, not fixtures. Separately protected roster and authored-value assertions still require human approval for intentional edits. Runtime ruleset hashes and save/replay compatibility are unchanged.

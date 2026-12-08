---
name: run-checks
description: Run the specified work-package checks and preserve exact results.
---

1. Run the focused verification in the brief and check the exact criterion IDs are discovered.
2. Run `npm run check:fast`, then `npm run check` when the milestone has enabled their suites. Keep unavailable gates explicit; never disable failures.
3. Save commands and outcome lines in the package log. For a regression, record seed, setup and first divergence where applicable.

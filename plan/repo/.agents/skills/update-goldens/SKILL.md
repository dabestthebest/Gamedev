---
name: update-goldens
description: Update expected results only when the brief and human approval permit it.
---

1. Diagnose the first divergence and establish an intended rule change. Confirm scope and human `test-change-approved` approval for protected outputs.
2. Use `npm run golden:update` and `npm run golden:diff` for deterministic goldens or `npm run e2e:update` for screenshots; never hand-edit expected results.
3. Record changed files, reason and output; rerun the originating suite and request review.

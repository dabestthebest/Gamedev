---
name: add-ruleset-entry
description: Transcribe schema-validated game data and update its fixture only in the owning package.
---

1. Read the owning design table, content registry and schema. Keep stable IDs, insertion order, numeric units, unlock references and localized keys.
2. Change only the data paths in the brief. Use `npm run data:check` and `npm run content:check`; regenerate outputs with `npm run gen`.
3. Refresh the frozen fixture with `npm run fixtures:ruleset` only in the approved content package. Verify exact data parity and update the handoff.

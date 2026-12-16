# WP-171: Check shipped content authoring

| Field | Value |
|---|---|
| Milestone / lane / type | M3 / H / contract |
| Depends on | [WP-071](WP-071-transcribe-world-system-ruleset-data.md) |
| Unblocks | — |
| Owned rules | — |

- **Scope:** Validate the shipped content and English input in `data:check`. Reuse the catalog and belief-tag checks and make the loader's technology diagnostics actionable. No content, fixture, runtime display, or protected assertion changes.
- **Related rules:** ARCH-740, ARCH-745, ARCH-750, ARCH-780, REG-400, REG-410, REG-420, TECH-040.
- **Budget:** 600 changed lines.

## Acceptance

1. **WP-171-AC1 — ARCH-780, REG-400:** Report missing English keys and undocumented shipped IDs, with the file, ID, and missing entry. Shipped data passes.
2. **WP-171-AC2 — TECH-040, REG-410:** Report missing or inconsistent item/technology links, plus unregistered unlock IDs. Keep documented future unlock targets valid.
3. **WP-171-AC3 — ARCH-740, ARCH-745:** Report the expected belief tags even if a missing tag field also fails the schema. Preserve schema checks and existing policy roster validation.

## Verification

Run `npm run data:check`, `npm run check:fast`, and the plan validator. Record results in `docs/progress/log/WP-171.md`.

# WP-122a: Register AI focus and posture data

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-070c](WP-070c-register-automation-scoring-constants.md) |
| Unblocks | [WP-122](WP-122-estimate-strength-and-plan-war-posture.md), [WP-110c](WP-110c-enforce-ai-war-grace-from-profiles.md), [WP-122b](WP-122b-project-visible-strength-and-threat.md), [WP-124m](WP-124m-register-ai-difficulty-fields.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Under ARCH-170, register the six leader-to-civilization associations, `focusPref` and `aiPersonality` from [civilizations.md tables 3.1–3.2](../design/civilizations.md#31-civilizations), the named WP-122 tuning constants and focus weights from [ai.md table 3.3 and section 4](../design/ai.md#4-constants), and the difficulty inputs WP-122 needs from [victory-flow.md table 3.4](../design/victory-flow.md). Reuse already registered constants. Report undefined values instead of substituting defaults.

Keep setup and city-state defaults unchanged. Full roster data is deferred-to-WP-150, additional leader behavior is deferred-to-WP-153, difficulty application outside WP-122 is deferred-to-WP-157, and operation gathering and launch are deferred-to-WP-123.

Expose the profiles as non-display data in `Ruleset.aiProfiles` and the new constants in `AIPLANNING`. Do not add display records or change the existing `AI` namespace.

Owned paths are listed in the work-package index.

## Acceptance checks

1. **WP-122a-AC1 — ARCH-170, AI-100, AI-110, AI-115.** Authored and frozen leader records match the canonical associations, personality and focus preferences.
2. **WP-122a-AC2 — ARCH-170, AI-130, AI-180, AI-440, AI-450, AI-470.** The authored and frozen rulesets expose the same tuning inputs in the canonical units.
3. **WP-122a-AC3 — ARCH-170.** Reject malformed leader and difficulty records.

Run the focused acceptance check, ruleset validation, generation checks, and the checkpoint suite. Record generated fixture changes and deviations in `docs/progress/log/WP-122a.md`.

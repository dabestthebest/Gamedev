# WP-027a: Activate Great People in the browser

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-026](WP-026-build-screens-map-hud-and-input-routing.md), [WP-117](WP-117-activate-great-people-and-transfer-great-works.md) |
| Unblocks | None |
| Human checkpoint | PT-3 |
| Owned rules | None; ships the actionable portion of UI-350 (WP-027) |

Show Activate or Retire for the selected Great Person and submit `ActivateGreatPerson`. Tile overlays, aura indicators and guidance to the nearest site remain deferred-to-WP-027.

## Acceptance checks

1. **WP-027a-AC1 — UI-350.** Activate an eligible Great Person in the browser.
2. **WP-027a-AC2 — UI-350.** Generals and Admirals show Retire; submitting it consumes the unit.
3. **WP-027a-AC3 — UI-350.** An ineligible selection shows an unavailable action and the validation reason.

# WP-133a: Register faith purchase and belief contracts

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-132](WP-132-execute-missionary-and-inquisition-actions.md) |
| Unblocks | [WP-133](WP-133-buy-with-faith-and-apply-belief-effects.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register the existing `purchase.allow`, `city.hasActiveBuilding`, `tile.followsOwnReligion`, and `combat.targetFollowsOwnReligion` contracts before WP-133 wires their consumers.

## Acceptance checks

1. **WP-133a-AC1 — REL-820, REL-830.** The generated effect registry evaluates matching and nonmatching faith purchase targets.
2. **WP-133a-AC2 — REL-910.** The generated condition registry evaluates active buildings.
3. **WP-133a-AC3 — REL-420.** The generated condition registry distinguishes friendly and foreign combat targets.

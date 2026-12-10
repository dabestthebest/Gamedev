# WP-108a: Apply denouncements

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / S |
| Depends on | [WP-107a](WP-107a-settle-peace-and-deliver-deals.md) |
| Unblocks | [WP-108](WP-108-enforce-treaties-and-handle-joint-wars.md) |
| Human checkpoint | PT-3 |
| Owned rules | `DIP-480..DIP-500` |

## Scope and deliverables

Canonical input: [diplomacy.md](../design/diplomacy.md#28-denunciation).

- **DIP-480** `Denounce {target}` is valid between met living majors at peace (`ERR_DIP_AT_WAR`), holding no treaty, including one under notice (`ERR_DIP_TREATY_ACTIVE`), when A has no active denunciation of B (`ERR_DIP_ALREADY`).
- **DIP-490** **Effects:** `View(A→B).denounced = turn` (active while `turn < denounced + DENOUNCE_TURNS`); `G(B→A) += G_DENOUNCE`; B applies `attitude.denounced_us` toward A; every other living major C that has met both applies toward A `attitude.denounced_friend` (-5, or -10 if allied with B) when friends with B, or `attitude.denounced_enemy` when at war with B or denouncing B; deals between them whose origin is not `peace` end, cause `denounced`, A breaker (DIP-690); open borders end both ways, except open borders granted by a running deal of origin `peace`; proposals between them are deleted; `Denounced {by, target}`; `relocateIllegalUnits`.
- **DIP-500** While `denouncedEither(A, B)`, the only `Propose` kinds valid between A and B are a gift (a `deal` with empty `take`) and `peace` (`ERR_DIP_DENOUNCED`); demand and promise requests between them are refused `ERR_DIP_DENOUNCED`. `DeclareWar` (DIP-280), `Denounce` (DIP-480) and `CancelTreaty` are not affected.

## Acceptance checks

1. **WP-108a-AC1 — `DIP-480`.** Denouncement refuses unseen, warring, and treaty-bound majors and cannot be repeated while active.
2. **WP-108a-AC2 — `DIP-490`.** Close a trade and remove its passage without closing a peace deal or the passage it granted; record grievances and observer attitude.
3. **WP-108a-AC3 — `DIP-500`.** Block proposals in both directions except peace and gifts. Gift settlement remains with WP-109.

## Verification and handoff

Run focused acceptance and full milestone checks; record results in `docs/progress/log/WP-108a.md`.

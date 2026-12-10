# WP-070g: Correct automation routing and scoring

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md) |
| Unblocks | — |
| Human checkpoint | PT-2 |
| Owned rules | None; WP-070 retains AI-380 and AI-410 |

Read [AGENTS.md](../../AGENTS.md), [status](../progress/STATUS.md), and [AI design](../design/ai.md).
Owns the AI job, automation and view modules, the tile resource selector re-export, the WP-070g acceptance suite and the progress log (exact paths in the index).

1. **WP-070g-AC1:** An interrupted Builder move must not apply the job at the stopping tile.
2. **WP-070g-AC2:** Route road jobs around unbuildable missing road segments.
3. **WP-070g-AC3:** An eligible Builder can follow a detour even when the first step does not reduce hex distance. Longer routes use movement's border permission with the known owner.
4. **WP-070g-AC4:** A Scout with Shipbuilding can follow a known sea route to a frontier.
5. **WP-070g-AC5:** Naval recruitment considers Harbor frontiers for inland cities, using the same border permission as the exploring unit.
6. **WP-070g-AC6:** A luxury supplied by a City Center is not missing.

Run the focused WP-070/WP-070g acceptance tests and `npm run check:fast`.

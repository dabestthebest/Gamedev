# WP-124l: Plan barbarian raiders

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md), [WP-124g](WP-124g-register-world-system-ai-constants.md) |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-890..AI-910` |

- **AI-890** **Roles.** Spawns, camps, guards, unit types, sacking and entry limits are world.md's (ruling B6; WORLD-130, WORLD-200 to WORLD-330, WORLD-350). A camp's **guard** is the unit named by `world.camps[t].guard`: it never moves or attacks (WORLD-350), and the planner issues no command for it. Every other barbarian unit is a **raider** whose **home** is `world.homes[unit]` (WORLD-290): its camp tile, or for a rebel (CITY-480, WORLD-280) its city. A unit without an entry is homeless (AI-910).

- **AI-900** **Raiders** act ranged first, then the others, each group in ascending `UnitId`, on the barbarian visible set (MAP-940). Each takes the first item that applies, then ends its turn: (1) below `BARB_PILLAGE_HP`: `Pillage` its tile if possible, else move to a reachable pillageable tile within `RAIDER_RANGE` of home and pillage it (UNIT-970; `PILLAGE_COST` may use all its movement), else head home (AI-910); (2) capture a reachable lone civilian (UNIT-760); (3) attack the best AI-580 target within `RAIDER_RANGE` of home when the predicted damage dealt is at least the damage taken; a City Center only with a melee unit whose predicted attack brings it to 0 HP (a sack, WORLD-330), never with a ranged raider; (4) pillage a reachable improvement or district within range; (5) move toward the nearest visible non-barbarian unit, improvement or city within range; (6) head home. Naval raiders (WORLD-230) rank embarked units and Traders first in (2) and (3), and take coastal raids (UNIT-970) in (1) and (4).

- **AI-910** **Home and leash.** Heading home moves the raider by `findPath` toward its home: a raider whose home camp has no guard enters the camp tile and becomes its guard (WORLD-300); with a guard it stops on a tile adjacent to the camp; a rebel stops within 1 of its city. A raider never ends a move more than `RAIDER_RANGE` from its home (camp tile or rebel city), and every move obeys world.md's entry limits (WORLD-300, WORLD-320). A homeless unit measures `RAIDER_RANGE` from its current tile, and in place of heading home moves toward the nearest camp in `world.camps` with no guard and enters it, else stays where it is.

- **Owns in the game repo:** `src/ai/barbarians.ts`, `src/ai/plan.ts`, `src/ai/view.ts`, `src/rules/movement/referenceRoute.ts`, `tests/acceptance/wp-124l-plan-barbarian-raiders.test.ts`, `docs/progress/log/WP-124l.md`, `docs/workpackages/{index.json,WP-124l-plan-barbarian-raiders.md}`.

## Acceptance checks

1. **WP-124l-AC1.** Check that camp guards receive no orders.
2. **WP-124l-AC2.** Check raider attack and pillage priorities.
3. **WP-124l-AC3.** Check return paths, homeless units and leash.

Use [AI scenarios 17 and 35](../design/ai.md#9-test-scenarios) for wounded pillage and the idle camp guard.

## Verification

Run the focused acceptance suite and `npm run check:fast`. Keep the implementation at or below 600 non-generated lines.

# WP-124k: Plan city-state and Free City decisions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-111a](WP-111a-expose-city-state-diplomacy-queries.md), [WP-113](WP-113-revolt-and-rejoin-through-free-cities.md), [WP-124f](WP-124f-choose-city-state-production.md), [WP-124g](WP-124g-register-world-system-ai-constants.md), [WP-124m](WP-124m-register-ai-difficulty-fields.md) |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-860..AI-880` |

- **AI-860** **City-state planner.** Units use AI-560 to AI-600 with every move ending within `CS_LEASH` of its territory (CS-150), attacking hostile units there (suzerain's enemies included, CS-800), else returning home. City-state units skip AI-550's capture step and AI-580's 0-HP City Center candidates and never pillage (CS-150). Production (CS-110), first that applies: (1) at war or with a hostile unit within 3 of its border, below `CS_UNIT_CAP`: its best unit; (2) the next walls; (3) its district on the AI-360 step 3 tile ("no focus" column, AI-350); (4) that district's buildings; (5) units to the cap. Then `SetAIMemory`, `EndTurn` (CS-160).

- **AI-870** **Envoys and levies.** Each unspent envoy goes, one at a time with re-scoring, to the met city-state with the best `ENVOY_SCORES` sum: 10 for the first envoy there, 6 on reaching 3, 5 on reaching 6, +8 if it makes the AI suzerain or ends a rival's suzerainty, +4 if the AI is suzerain with a rival within 1 envoy, x `ENVOY_FOCUS_MULT`% for a matching type (scientific: science; cultural: culture; militaristic or industrial: domination), -3 if nearer a rival's capital than its own. While the AI is suzerain of a contested city-state (a rival within 1 envoy of it), it keeps `difficultyRow(state, ctx).aiEnvoyKeep` envoys unspent (victory-flow.md table 3.4). Quests worth under `QUEST_MAX_TURNS` turns of a unit's time give `+QUEST_BONUS` to their candidate. The AI levies (CS-700) a city-state it is suzerain of when it is at war with, or in `buildup` against, a target that owns a city within `LEVY_RANGE` of the city-state's City Center, and its gold minus `levyPrice` is at least the reserve (AI-330).

- **AI-880** **Free Cities planner** (loyalty.md section 8): units never move or melee; each Free City whose walls stand (UNIT-650, UNIT-670) strikes the visible enemy unit within `CITY_STRIKE_RANGE` with the lowest HP (ties lowest ID); a Free City without standing walls does not strike; then `SetAIMemory`, `EndTurn`.

- **Owns in the game repo:** `src/ai/cityStates.ts`, `src/ai/plan.ts`, `src/ai/view.ts`, `tests/acceptance/wp-124k-plan-city-state-and-free-city-decisions.test.ts`, `docs/progress/log/WP-124k.md`.

## Acceptance checks

1. **WP-124k-AC1.** Check city-state tactical leash and attack limits.
2. **WP-124k-AC2.** Check envoy scores and levy reserves.
3. **WP-124k-AC3.** Check that Free Cities strike without moving.

Use [AI scenarios 18, 49 and 50](../design/ai.md#9-test-scenarios) for the leash, envoys and levies, and Free City strikes.

## Verification

Run the focused acceptance suite and `npm run check:fast`. Keep the implementation at or below 600 non-generated lines.

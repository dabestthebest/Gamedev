# WP-157: Apply difficulty to simulation and setup

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-150](WP-150-ship-the-full-roster-and-victory-data.md), [WP-153](WP-153-apply-leader-personalities-and-difficulty.md) |
| Unblocks | [WP-158](WP-158-present-victory-progress-and-game-end.md), [WP-161](WP-161-run-determinism-and-golden-suites.md), [WP-162](WP-162-enable-full-game-smoke-nightly-and-weekly-gates.md) |
| Human checkpoint | PT-4 |
| Owned rules | `VIC-150..VIC-210` |

## Scope and deliverables

Test the four declared rows on equal starting states, and show bonuses apply only to intended AI seats.

- **Owns in the game repo:** `src/rules/victory/**/!(slice|commands|events).ts`, `tests/unit/rules/victory/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-157-apply-difficulty-to-simulation-and-setup.test.ts`, `docs/progress/log/WP-157.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/victory-flow.md](../design/victory-flow.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Difficulty

Canonical input: [victory-flow.md](../design/victory-flow.md#23-difficulty).

- **VIC-150** The four levels are table 3.4 (`difficulties.json`); one level applies to the whole game. The human gets no yield or cost modifier at any level. Table 3.4 is the only copy of every difficulty number; other documents read it through the engine helper `difficultyRow(state, ctx)` (ARCH-450; table 3.15).
- **VIC-160** **AI percentages.** An AI-controlled major gets the effects of table 3.5 (source kind `difficulty`, ID the level, label `BD_DIFFICULTY` with the level name), with `p = aiYieldPct` and `g = aiGrowthPct`: `production.pct` `p` for the item classes listed there, which include `wonder` only when `p < 0` (DIST-820); `yield.pct` `p` on science, culture, faith and gold in the percentage step (CITY-540); `growth.pct` `g` (the `G` of CITY-350); `influence.pct` `p` (CS-300). Food yield, great-person points, era score, combat strength, loyalty, costs and prices are unchanged. An effect whose value is 0 is omitted.
- **VIC-170** **Human bonus against barbarians:** `combat.strength` `humanBarbarianCs` for every combatant of the human (unit, city, Encampment) whose opponent belongs to `faction.barbarian` (scope `civ`, conditions `owner.controller human` and `combat.opponentOwner barbarian`; part label "Difficulty against barbarians"; UNIT-530 applies it to every combatant of the civilization).
- **VIC-180** **War grace:** before turn `warGraceTurn`, an AI-controlled major's own `DeclareWar` on the human and its declaration in a joint war against the human (DIP-610) are refused (`ERR_DIP_GRACE`, DIP-940); automatic joins under DIP-320 (the human declared war on the AI's defensive-pact or alliance partner) are allowed. diplomacy.md enforces this in its war-declaration validation, reading `difficultyRow(state, ctx).warGraceTurn`.
- **VIC-190** **Barbarian border turn:** while `meta.turn < barbarianBorderTurn`, barbarian units other than rebels may not enter tiles the human owns or attack the human's units, cities or Encampments on them. world.md WORLD-320 applies it, reading `difficultyRow(state, ctx).barbarianBorderTurn`; there is no other copy of the value.
- **VIC-200** **AI behaviour fields** `aiTopChoices`, `aiWarMotivation`, `victoryDenialMax`, `aiEnvoyKeep` and `ratioHumanDivisorPct` are read only by ai.md: AI-930 picks production uniformly among the `aiTopChoices` best jittered utilities (1 = always the best) and adds `aiWarMotivation` to every war motivation; at most `victoryDenialMax` AIs at a time act against a leader's victory (AI-850, ruling B11); AI-870 keeps `aiEnvoyKeep` envoys unspent while the AI is suzerain of a contested city-state; AI-940 divides the power ratio against the human by `ratioHumanDivisorPct` / 100. Table 3.5 generates no effect from any of them. ai.md keeps no copy of these numbers (section 6). They change decisions, never rules.
- **VIC-205** **Close-to-victory weight** (ruling E14): `closeToVictoryPct` scales diplomacy.md's `attitude.close_to_victory` modifier (near -5, imminent -10, each x `closeToVictoryPct` / 100) in each AI's attitude toward a major close to victory. diplomacy.md reads `difficultyRow(state, ctx).closeToVictoryPct` and keeps no constant of its own.
- **VIC-210** Difficulty never changes tech, policy or faith costs (TECH-220, POL-220, REL-810), map generation or city-states.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-157-AC1 — Package outcome.** Test the four declared rows on equal starting states, and show bonuses apply only to intended AI seats.
2. **WP-157-AC2 — `VIC-150`, `VIC-160`, `VIC-170`, `VIC-180`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Component production (VIC-520, VIC-160). Given King, AI B has recruited Robert Goddard (his legacy is active), a B city with production 60 (600 tenths), no overflow, building the Booster: `q = 15 + 15`, `P = 600 + 180 = 780` tenths, so the Booster (5,000) completes on the 7th turn. A human city with production 60 whose owner has recruited Goddard gets `P = 690`: 8 turns.
3. **WP-157-AC3 — `VIC-190`, `VIC-200`, `VIC-205`, `VIC-210`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-157-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-157-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-157-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-157` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-157.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.

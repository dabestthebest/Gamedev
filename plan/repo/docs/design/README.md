# Design specification: how to read and write these documents

`docs/design/` is the game's rulebook. Each file specifies one system completely enough that a coding agent can implement it and write tests for it without asking questions. Work packages (`docs/workpackages/`) cite these rules by ID.

## Files

| File | Prefix | System |
|---|---|---|
| content-registry.md | REG | Every content ID (terrain, resources, units, buildings and so on), its display name and where it unlocks |
| technology.md | TECH | The 40-tech tree, costs, eurekas, research rules |
| map.md | MAP | Map sizes and types, generation, start placement, fairness test, visibility |
| tiles-improvements.md | TILE | Terrain and feature yields, resources, improvements, builders, roads, movement costs, chopping, pillage and repair |
| cities.md | CITY | Founding, territory, citizens, growth, housing, amenities, production, purchase, specialists, gold economy, upkeep, capture, raze, liberate |
| districts-buildings-wonders.md | DIST | Districts, adjacency, cost scaling, buildings, world wonders, projects other than victory projects |
| units-combat.md | UNIT | Unit roster, movement, zone of control, embarkation, combat, promotions, upgrades, strategic resources, healing, city combat |
| eras-ages.md | ERA | Eras, era score, golden, normal and dark ages, dedications |
| culture-policies.md | POL | Culture, policy trees, policy costs, great works, culture victory |
| religion.md | REL | Faith, pantheons, religions, beliefs, spread, religious units |
| great-people.md | GP | Great-person types, points, rosters, recruitment, patronage, activation |
| loyalty.md | LOY | Loyalty pressure, effects, free cities, occupation |
| trade.md | TRADE | Traders, trade routes, route yields, roads laid by traders |
| city-states.md | CS | City-state types, envoys, bonuses, suzerainty, quests, levies |
| diplomacy.md | DIP | Relationships, attitude modifiers, actions, deals, alliances, war and peace |
| world.md | WORLD | Barbarians, tribal villages, natural wonders |
| civilizations.md | CIV | The six civilizations: leaders, abilities, unique units and buildings, start biases, personalities, colours, city names |
| victory-flow.md | VIC | Victory conditions, defeat, warnings, score display, setup options, difficulty levels, turn structure, end of game, save and autosave |
| ai.md | AI | AI architecture and every AI decision |
| ui-ux.md | UI | Screens, HUD, lenses, notifications, tooltips, input and hotkeys, onboarding, Civilopedia, settings, accessibility |
| art-audio.md | ART | Art direction, asset pipeline, sprite mapping, animation, audio events and music |
| testing-balance.md | TEST | Test strategy, fixtures, simulations, balance targets, calibration procedure, playtest checklists |
| ../architecture.md | ARCH | Code architecture (separate file, one level up) |

## Rule IDs

- Every rule has an ID: `PREFIX-NNN`, for example `CITY-014`. Number in steps of 10 within a section (010, 020, ...) so that rules can be inserted later.
- IDs never change meaning. A rule that is replaced is marked `(withdrawn: see CITY-045)`, not deleted.
- One rule states one testable behaviour. Write it as a precise statement, with the formula or table it uses.
- Work packages and test names cite rule IDs, for example `test("WP-033-AC2 DIST-041: campus +1 science per adjacent mountain", ...)`.

## Content IDs

- Every piece of content has a global ID of the form `category.name`, in lower snake case. Examples: `unit.warrior`, `bld.library`, `dist.campus`, `won.pyramids`, `tech.bronze_working`, `res.iron`, `ter.grassland`, `feat.woods`, `imp.farm`, `proj.utopia`, `pol.tradition_opener`, `bel.god_of_the_sea`, `civ.rome`, `cs.geneva`, `nw.mount_kilimanjaro`, `gp.great_scientist`, `promo.battlecry`, `era.ancient`.
- `content-registry.md` is the master list. Any other document that needs a new content item adds it to the registry in the same change.

## Numbers

- Exact numbers only; no "about" or "roughly" in a rule. Derivations and the research behind them go in the "Derivation" section, not in the rule.
- Internally, every yield, stockpile, cost and progress value is an integer in tenths (fixed point x10) (ARCH and canonical ruling D3). Rules are written in whole units for readability: "+2 science" means +20 tenths. Every rule that divides or applies a percentage states where rounding happens (`floor` unless the rule says otherwise).
- Every tunable value is a named constant in the document's "Constants" table, with an `UPPER_SNAKE_CASE` name, a value, a unit, a tuning range and a source. Rules refer to constants by name.
- Formulas use code-like notation: `round5(x)` rounds to the nearest multiple of 5 (halves round up); `floor`, `ceil`, `min`, `max`, `clamp(x, lo, hi)`.
- `eraIndex` is 0 for Ancient through 5 for Modern.
- Randomness always comes from the game's seeded RNG (ARCH).

## Required sections in every design document

1. **Purpose and player experience.** What the system is for, and what it should feel like. Name the player feedback it answers.
2. **Rules.** Numbered rules (above), grouped in subsections.
3. **Data tables.** The content of the system, keyed by content ID, with every field the implementation needs.
4. **Constants.** The table described above.
5. **Edge cases.** Explicit outcomes for the awkward situations.
6. **Interactions.** Which rules in other documents this one reads or affects, cited by ID or document section.
7. **Player-facing information.** What the UI must show, and which `Breakdown` lines make up each displayed number. The screens themselves are specified in `ui-ux.md`.
8. **AI hooks.** The decisions the AI must make for this system. The decision logic is in `ai.md`.
9. **Test scenarios.** At least 8 concrete Given/When/Then examples with exact numbers, suitable for direct use as acceptance tests. Use small ASCII maps where position matters.
10. **Out of scope.** What is deliberately left out, including franchise features that are cut.
11. **Derivation.** Short notes on where the numbers come from (franchise value, scaling, player feedback), pointing to `plan/research/` reports.
12. **Tuning notes.** What the nightly simulation should watch, and which constants to move first.

# Civilization-style browser game

Build a polished, compact, single-player 4X game. One human leads a civilization from founding its first city through the Modern era, against one to three AI rivals. Compact means a smaller roster and shorter campaign, not cutting selected systems.

## The campaign

1. **Explore and settle.** Pick a civilization, rivals, world type and size, difficulty, and seed. Scout a pointy-top hex map, settle around terrain and freshwater, and contend with barbarians, villages and city-states. Each tile stacks at most one military and one civilian unit under the applicable ownership and movement rules.
2. **Specialize and compete.** Grow cities around housing, amenities and district adjacency. Unlock units, buildings, wonders and abilities through 40 technologies across six eras. Eurekas speed research; culture buys social policies. Balance loyalty, faith and religion, great people, eras and ages, and trade routes that lay roads. Overseas movement, naval forces and coastal infrastructure matter.
3. **Choose a path to victory.** Control every rival original capital for domination, complete the Rocketry space-launch sequence for science, or adopt the required policies and complete Utopia for culture. There is no religious or score victory and no hard turn limit. Turns 150–200 are the typical win target, with sessions scoped for roughly 1½–2 hours.

Six civilizations have named leaders, abilities and uniques. Diplomacy includes visible attitudes and reasons, deals, war and peace, open borders, denouncements, joint wars, alliances and defensive pacts. Desktop mouse and keyboard, local saves and autosaves, accessible panels, animation and sound are part of the plan. Multiplayer, hot-seat, touch-first controls, a separate civics tree, and calendar years are not in scope.

## Implementation

The game is a static TypeScript app built with Vite. PixiJS renders the map, Preact renders panels, and a Web Worker plans AI turns. The command-driven simulation is deterministic: seeded randomness, integer-tenths economy, schema-validated content, and replayable state. The art comes from the pinned and attributed external sources in the rulebook. The output is a multi-file site.

| Milestone | Playable or reviewable result |
|---|---|
| M0 | Scaffold, engine contracts and reproducible test kit |
| M1 | Rendered vertical slice with working turns, starter AI and saves |
| M2 | Core empire loop, including trade, builders, districts, policies and naval play |
| M3 | Connected world systems and three-rival playtest |
| M4 | Full roster, victory routes, content, audio and complete-game checks |
| M5 | Calibrated balance, final art and animation, and release checks |

## Read in this order

- [User decisions](../../../decisions.md) and [canonical rulings](../../../canonical-rulings.md) settle scope and conflicts.
- The [design rulebook](../design/README.md), [architecture](../architecture.md), and [ADRs](../adr/0008-work-package-process-and-ci-guard.md) are the implementer’s references.
- The [package catalog](../workpackages/README.md) names implementation owners, dependencies and exit gates; [status](../progress/STATUS.md) tracks actual progress. The [agent setup guide](devin-setup.md) explains how to dispatch.
- The [research workflow](../../../research/agent-workflow.md) and other research reports explain how the plan was derived; they do not override the decisions or rulings.

**Glossary:** A **WP** is one reviewable package, session and PR. A **lane** owns a module family; only one WP in each lane can be active. A **contract** defines a shared type, registry, import boundary or round order and changes serially. A **rule ID** names an implementable requirement. A **scenario ID** identifies a numbered design fixture. A **golden** is shared expected deterministic output, changed only by the approved tool and review.

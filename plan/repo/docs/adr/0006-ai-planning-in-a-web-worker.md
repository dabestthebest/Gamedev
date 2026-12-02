# ADR 0006: AI planning in a Web Worker

## Status

Accepted, 2026-11-30. Implements canonical rulings D2 and B12. Architecture rules ARCH-520 to ARCH-550, Table 3.16.

## Context

Long AI turns are one of the franchise's most repeated complaints ("resolve AI turns in about a second"; PC Gamer: inputs during turn processing "don't resolve"). Ruling B12 caps all AI turns together at 2 s. Up to three AI majors, up to six city-states, the Free Cities and the barbarians plan every round, and the full-scope AI plans districts, religion, trade, diplomacy and naval operations. JavaScript on the main thread would freeze rendering and input during that work.

Two designs were considered (`tech-arch.md` 3.1). civ-clone runs the whole engine in a worker and patches the page's copy; its own to-do list documents listener leaks, cached canvases of about 160 MB and once-per-frame rebuilds, and every human move pays a round trip. The alternative keeps the authoritative state on the main thread and uses the worker only for AI planning on a copy.

## Decision

- The main thread holds the authoritative `GameState` in the `GameController`; human commands apply synchronously.
- When the human ends the turn, the controller posts a structured clone of the state to one long-lived AI worker (which built its own ruleset from the same raw JSON at start-up).
- The worker plans each AI-controlled civilisation in ID order with `planCivTurn`, **applying each command to its copy as it goes**, and posts one batch per civilisation `{ civ, commands, hashAfter }`.
- The main thread re-applies every command through `applyCommand`, which re-validates it; in development and tests it compares state hashes after each batch. A rejected command or a hash mismatch is a divergence: logged, failing tests, and answered by re-planning from the authoritative state.
- `SyncAIHost` implements the same interface in-process; Node simulations and tests use it, and the controller falls back to it if the worker fails.
- AI planning is deterministic: work-bounded loops, keyed AI randomness, no clocks. It reads the state only through a fog-filtered view.
- AI memory lives in the game state and changes only through the `SetAIMemory` command. Answers to proposals during another civilisation's turn are rules (diplomacy and city-state acceptance), never calls into the AI.
- During the AI phase the human can pan, zoom, select and read every screen; command buttons are disabled with a reason; only events the human can see are animated, at double speed, and can be skipped.

## Consequences

- The interface stays responsive during the AI phase, and the AI phase is bounded by planning work rather than animation.
- Worker and main thread produce identical results because both run the same deterministic engine on the same commands; the hash check catches any divergence early.
- The structured clone costs about 9 ms for a large state (`tech-arch.md` 1.5), within the 20 ms budget.
- AI code cannot touch the DOM or the host and cannot call back into the main thread; it is testable in Node.
- Two rulesets and two copies of the state exist during the AI phase (memory cost a few MB).
- The AI phase streams: the first civilisation's moves can animate while later ones are still being planned.

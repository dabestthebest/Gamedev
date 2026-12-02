# ADR 0002: Deterministic, command-based rules engine

## Status

Accepted, 2026-11-30. Implements canonical ruling D2. Architecture rules ARCH-270 to ARCH-490 and ARCH-580 to ARCH-650.

## Context

The game must save and load reliably over about 200 turns, let the AI and the human play by the same rules, run AI turns in a Web Worker, support headless AI-vs-AI simulations for balance, and be tested by a coding agent through goldens and replays. Several precedents point the same way: Game Programming Patterns ("the AI code simply emits Command objects"), boardgame.io (moves are pure; the PRNG state lives in the game state), Unciv (one serialisable root object, transient caches, headless simulation). MDN notes that transcendental `Math` functions can differ between browsers, so floating-point curves are not reproducible across engines.

Many work packages will change the rules in parallel, so the engine also needs a structure that lets systems be added without editing each other's code.

## Decision

- **One plain-data `GameState`**: JSON-compatible values only, IDs instead of references, no classes, no `undefined`, no optional properties. It is split into a small core and one slice per game system.
- **State changes only through `applyCommand(state, cmd, ctx) -> ApplyResult`**, which validates, mutates the state in place, runs reactions, and returns the events it emitted. The UI and the AI emit the same `Command` objects; `validateCommand` explains refusals with an i18n reason key; `legalCommands` enumerates legal moves for property tests.
- **Systems are modules** (`src/rules/<system>/`) that register command handlers, event reactions, round steps, blockers, invariants and effect providers. A generated registry composes them; systems react to each other through events instead of importing each other, and import values only from systems earlier in a fixed order.
- **Determinism rules**: no `Math.random`, `Date`, timers, `Intl`, locale comparison, `**` or transcendental `Math` in `core`, `data`, `rules` and `ai` (lint-enforced). Non-linear curves are committed integer tables generated at build time (combat damage, AI power, n^1.5). Every iteration order is defined and every sort has an ID tie-break.
- **Randomness**: sfc32 generators, seeded by cyrb128 of the seed string and a stream name. Five stored streams (combat, barbarians, city-states, great people, general) live in `meta.rng`; keyed streams (map generation, setup, villages, AI) are re-derived from the seed and their keys.
- **Hashing**: `hashState` is cyrb128 of canonical JSON (sorted keys). Determinism, save/load and worker-versus-in-process equality are tested on every PR; per-round hash goldens guard against unintended changes.
- **The round**: civilisations act in ID order; the last `EndTurn` runs `processRound`, whose 25 steps have a fixed order (`docs/architecture.md` Table 3.11).

## Consequences

- Saves are just the state; load is parse, migrate, check invariants. Replays and bug reports are a setup plus a command list.
- The worker can plan on a copy and the main thread can re-validate the same commands with identical results.
- Headless simulations run the real engine in Node, so balance gates measure the shipped rules.
- Golden hashes catch accidental rule changes; intended changes require `golden:update` and an explanation.
- In-place mutation is fast but means nothing outside `applyCommand` may write to the state; the controller exposes it read-only, and undo uses one snapshot.
- Some convenience is lost: rules code cannot call `Math.exp` or use floats for game numbers, and AI loops must be bounded by work, not time.
- Adding a system means adding files and regenerating the registry; changing a slice, command or event is a contract change with a schema version bump and a migration.

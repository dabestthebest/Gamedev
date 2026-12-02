# ADR 0008: Work-package process and CI guard

## Status

Accepted, 2026-11-30. Implements canonical ruling D7 and decision 14. Architecture rules ARCH-160 to ARCH-200, Tables 3.2 to 3.4 and 3.17.

## Context

A cloud coding agent (Devin or similar) builds the game from this plan. `agent-workflow.md` collected the failures reported for such agents: long sessions degrade; tasks drift beyond their scope; agents weaken or skip tests to get green; placeholders and "not implemented" code slip in; work is declared done too early; parallel sessions conflict on shared files; agents praise their own work. Its recommendations are small work packages, lanes by module ownership, contract hot spots, generated registries, a guard job in CI and human checkpoints.

## Decision

- **One work package = one session = one pull request**, of size S (at most 1 human-hour, 300 changed lines, 3 to 6 acceptance criteria) or M (1 to 3 hours, at most 600 changed lines excluding data, generated files, tests and assets, 6 to 15 criteria). Larger work is split. Each package lists the paths it owns, the files to read, its rule IDs, interfaces and acceptance criteria.
- **Lanes A to H** by module ownership (map and military, cities, empire and diplomacy, AI, rendering, interface, content, infrastructure); at most one package per lane in progress.
- **Contracts first**: the M0 contract package creates every slice, command and event type file from `docs/architecture.md`; later packages implement behaviour without editing shared types. Hot-spot files change only in packages of type `contract`, which update the architecture document in the same PR.
- **Generated registries**: systems, commands, events, effect kinds, migrations, constants, strings, screens, actions and animation steps are one file per entry, composed by `npm run gen`; CI checks the generated output.
- **Guard job** (`tools/guard.ts`, required): the diff stays inside the package's owned paths; merged acceptance tests and goldens are not modified without the human label `test-change-approved`; no hot-spot edits outside contract packages; no `TODO`, `FIXME`, `stub`, `not implemented`, `.skip`, `.only` or `test.todo`; every criterion ID appears in a test title; dependency changes come with a new ADR; the changed-line limit holds.
- **Lint-enforced architecture**: import DAG, determinism bans, test-focus bans.
- **Definition of done**: every criterion mapped to a green test, `npm run check` green on a branch rebased on main, the progress log updated, deviations listed, a different agent's review without open bugs, and a human approval. "NEEDS HUMAN: <reason>" is a correct way to stop.
- **CI**: guard, static, unit, determinism, golden, sim-smoke, e2e and build on every PR; a nightly job runs 200 simulated games, performance and all screenshots and opens an issue on failure. Failing jobs print at most 20 lines of `ERROR <id>: <reason>`.
- **Human checkpoints** after each milestone (contracts review, playtests, art reviews, release check).

## Consequences

- Parallel packages rarely touch the same file, so three to four sessions can run at once.
- Agents cannot quietly widen scope, weaken tests or leave stubs; the guard turns these into red CI with a one-line reason.
- The architecture document stays the single description of the contracts because contract packages must update it.
- Contract changes serialise through one lane, which slows changes to shared types; this is intended.
- The guard needs a human escape label, or agents would stall on legitimate test changes.
- The process costs human time at checkpoints (about 25 hours of playtest and art review over the project).

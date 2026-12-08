# Game implementation instructions

Read the active work-package brief and [status](docs/progress/STATUS.md) first. Consult the [overview](docs/plan/overview.md), [rulebook](docs/design/README.md), and [architecture](docs/architecture.md) for context. Recorded user decisions and canonical rulings take precedence over research and commentary.

## Scope

- One package, lane, branch `wp/WP-NNN-slug`, and PR. Use the paths listed in `docs/workpackages/index.json`, not the whole lane. Report ambiguous ownership instead of editing across lanes.
- Table 3.3 contract hot spots change only in a serial contract package. Update the architecture with the changed contract. Use code generation rather than editing outputs directly. Never change package scope just to get checks green.
- Follow the architecture import DAG. Rules code is deterministic and mutates state through commands; numbers come from the schema-validated ruleset. Do not use the wall clock, unseeded randomness or browser APIs in deterministic modules.
- No placeholders, focused/skipped tests, disabled checks, or changes to tests or goldens to conceal regressions. Protected changes require the documented human approval.

## Checks

- Add acceptance tests named with each WP criterion, the rule IDs, and applicable scenario IDs. Test from explicit fixtures and assert invariants. Keep existing assertions unless an approved spec change requires a revision.
- Verify with the commands in the brief, then `npm run check:fast` and `npm run check` as the milestone makes them available. Use the canonical scripts, and report any unavailable check with the owning package. Never report checks that did not run.
- For presentation changes, inspect the result and attach screenshots of the changed states. Regenerate protected screenshots and goldens only through the canonical commands with the required approval.

## Handoff

Use the PR template and record commands/results, deviations and interface handoff in `docs/progress/log/WP-NNN.md`. Request independent review, address findings and obtain human approval. Stop after one restart, a breached size cap or an unresolved dependency, permission or design choice; record `NEEDS HUMAN: reason` and the smallest decision needed. See [setup and dispatch](docs/plan/devin-setup.md) and [review rules](REVIEW.md).

# WP-001: Scaffold the game repository

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | — |
| Unblocks | [WP-002](WP-002-enforce-repository-boundaries-and-package-ownership.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-010..ARCH-070`, `ARCH-160..ARCH-170`, `ARCH-930`, `ARCH-990`, `TEST-010..TEST-030` |

## Scope and deliverables

Pin the stack and install the test runners; run the scaffold and static checks in a fresh clone.

- **Owns in the game repo:** `package.json`, `package-lock.json`, `.nvmrc`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`, `.prettierrc.json`, `.gitattributes`, `.editorconfig`, `CODEOWNERS`, `docs/architecture.md`, `tests/acceptance/wp-001-scaffold-the-game-repository.test.ts`, `docs/progress/log/WP-001.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Stack and toolchain

Canonical input: [architecture.md](../architecture.md#21-stack-and-toolchain).

- **ARCH-010** The game is a static web application written in TypeScript and built with Vite. The output of `npm run build` is a directory of static files (`dist/`) that runs from any static host and from any sub-path (`base: './'`). There is no server component. This is the user's "HTML only if achievable" (decision 12, ruling D1, ADR-0001).
- **ARCH-020** Every dependency is pinned to the exact version in Table 2.1 (no `^` or `~`), and `package-lock.json` is committed. CI uses Node.js 26 LTS (`.nvmrc` contains `26`); `package.json` declares `"engines": { "node": ">=24" }`. Adding, removing or upgrading a dependency requires an ADR (`agent-workflow.md` 3.6). A pin is only ever moved to a release at least 14 days old.
- **ARCH-030** TypeScript configuration (shared `tsconfig.base.json`): `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `noEmit`, `module: "preserve"`, `moduleResolution: "bundler"`, `target: "ES2022"`, `skipLibCheck`. Three projects extend it:
- **ARCH-040** Internal imports use the package.json `imports` map with explicit `.ts`/`.tsx` extensions, never relative paths that leave a module root (ARCH-110) and never tsconfig `paths`:
- **ARCH-050** Code style: named exports only (default exports only in config files); file names `camelCase.ts`, Preact components `PascalCase.tsx`, unit tests `*.test.ts`, end-to-end tests `*.spec.ts`. Prettier formats everything (`printWidth` 100, single quotes, trailing commas `all`). Comments `TODO`, `FIXME`, `XXX` and `HACK` are lint errors (`no-warning-comments`); unfinished work is left out and listed in the PR, never stubbed (`agent-workflow.md` 3.1).

### 2.2 Repository layout and npm scripts

Canonical input: [architecture.md](../architecture.md#22-repository-layout-and-npm-scripts).

- **ARCH-060** The repository layout is Table 2.2. A file belongs in exactly one of these places; a work package that needs a new top-level directory needs an ADR.
- **ARCH-070** The npm scripts are exactly those in Table 2.3. Agents run them, never ad-hoc equivalents, and CI runs the same scripts (Table 3.17). Every tool is a TypeScript file under `tools/` run with `node`.

### 2.4 Parallel work: lanes, hot spots, generated registries

Canonical input: [architecture.md](../architecture.md#24-parallel-work-lanes-hot-spots-generated-registries).

- **ARCH-160** (ADR-0008) Work packages are assigned to the lanes of Table 3.2. A lane owns a set of paths; at most one work package per lane is in progress at a time, and a work package changes only paths its lane owns plus the files its work-package document lists under "Owns" (D7, `agent-workflow.md` 3.5).
- **ARCH-170** The files in Table 3.3 are hot spots (contracts). Only work packages of type `contract` change them, one at a time, and every such change updates this document in the same pull request. A non-contract work package that needs a contract change stops with `NEEDS HUMAN: contract change: <file>: <reason>`.

### 2.15 Test architecture

Canonical input: [architecture.md](../architecture.md#215-test-architecture).

- **ARCH-930** Vitest runs in the Node environment with these projects (`vitest.config.ts`): `unit` (`tests/unit/**`), `property` (`tests/property/**`, fast-check with the fixed seed `FC_SEED` and `numRuns` from the test file), `acceptance` (`tests/acceptance/**`), `determinism` (`tests/determinism/**`), `golden` (`tests/golden/**`). Test names cite criterion and rule IDs: `test('WP-033-AC2 DIST-041: campus +1 science per adjacent mountain', …)`. `testing-balance.md` (TEST) holds fixtures, scenarios and balance procedures.
- **ARCH-990** A coding agent verifies a change in this order (`tech-arch.md` 3.13): Vitest, simulation smoke, dev server, Playwright with fixtures and `hexToScreen` clicks, screenshots it opens and describes, state assertions through `getState()`.

### 2.1 Test types and locations

Canonical input: [testing-balance.md](../design/testing-balance.md#21-test-types-and-locations).

- **TEST-010** Every automated test belongs to one type in table 3.1 and lives in that row's location. Vitest projects (ARCH-930) and `playwright.config.ts` include only those locations. For ARCH-200, a "test title" counts only if its file is included.
- **TEST-020** Titles read `<criterion IDs> <rule IDs> <scenario IDs>: <behaviour>`, for example `test('WP-033-AC2 DIST-350 DIST-T4: campus adjacency 3.5', ...)`. Scenario n in a document's section 9 is cited as `<PREFIX>-T<n>`; architecture.md's scenarios are `ARCH-T1` to `ARCH-T20`.
- **TEST-030** Vitest tests are deterministic: no network, no clock, no retry. Timeouts per test: `TEST_TIMEOUT_S` in the `unit` and `acceptance` projects, `PROPERTY_TIMEOUT_S` in `property`, `DET_TIMEOUT_S` in `determinism` and `golden`. Playwright retries are covered in TEST-920.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-001-AC1 — Package outcome.** Pin the stack and install the test runners; run the scaffold and static checks in a fresh clone.
2. **WP-001-AC2 — `ARCH-010`, `ARCH-020`, `ARCH-030`, `ARCH-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-001-AC3 — `ARCH-050`, `ARCH-060`, `ARCH-070`, `ARCH-160`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-001-AC4 — `ARCH-170`, `ARCH-930`, `ARCH-990`, `TEST-010`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-001-AC5 — `TEST-020`, `TEST-030`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-001-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm ci`, `npm run typecheck`, and `npm run test:unit` on the fresh scaffold.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-001.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.

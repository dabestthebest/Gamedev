# Code architecture (ARCH)

Status: binding contract, version 1 (2026-11-30; revised 2026-12-02 to merge every contract addition the design documents request). Prefix `ARCH`. Changes to this file are made only by contract work packages (ARCH-170) and recorded in an ADR.

This document fixes how the game is built: the stack, the repository, the modules and their import rules, the data model (`GameState`), every command and event, the turn structure and the exact order of per-round processing, determinism, saves, ruleset loading, the client, performance budgets and the test architecture. The design documents in `docs/design/` specify the game rules; this document specifies where and how those rules live in code. Where a design document and this document disagree on a code-level question (types, module boundaries, processing order), this document wins; on a game rule, the design document wins (canonical rulings D1 to D8 are the source of both). Two exceptions: the field lists of ruleset definitions (`TerrainDef`, `UnitDef` and the rest) are fixed by the design documents named in Table 3.7b, and the refusal keys a design document names are used as written (ARCH-350). Every contract addition that a design document's section 6 requested up to 2026-12-02 is merged here (ARCH-120); where this document and such a request still differ, report it to the planner rather than choosing.

Conventions follow `docs/design/README.md`: rules have IDs, numbers are exact, tunable values are named constants (section 4). Code identifiers are written in `code`. "Must" is implied in every rule.

Contents: 1 Purpose. 2 Rules (2.1 stack, 2.2 repository and scripts, 2.3 modules and imports, 2.4 parallel work, 2.5 numbers and IDs, 2.6 state model, 2.7 commands and events, 2.8 rules-engine composition, 2.9 turn structure, 2.10 determinism, 2.11 saves, 2.12 ruleset, 2.13 client, 2.14 performance, 2.15 tests). 3 Data tables (modules, lanes, hot spots, generated registries, core types, `GameState`, ruleset outline, effects, commands, events, round order, RNG streams, render layers, input routing, debug API, budgets, CI). 4 Constants. 5 Edge cases. 6 Interactions. 7 Player-facing information. 8 AI hooks. 9 Test scenarios. 10 Out of scope. 11 Derivation. 12 Tuning notes.

---

## 1. Purpose and player experience

The architecture exists so that a cloud coding agent can build a complete Civilization VI-style game one pull-request-sized work package at a time without breaking what earlier packages built, and so that the player gets a game that answers the franchise's most repeated complaints:

- **AI turns that take seconds, not minutes** ("resolve AI turns in about a second", `player-feedback.md`; B12: all AI turns together take at most 2 s). AI planning runs in a Web Worker while the main thread stays responsive; the camera and every screen stay usable during the AI phase (PC Gamer #13, `tech-arch.md` 2).
- **Every number explained** ("My kingdom for a tooltip", PC Gamer #2; Civ VII's launch UI). Every number the player sees is computed as a `Breakdown` of labelled contributions, so a tooltip can always list where it comes from (D3).
- **Saves that never break and games that replay identically.** The rules engine is deterministic and command-based: the same seed and the same commands give the same game, on every browser, after any save and load (D2).
- **No hidden-unit stalls, no lost inputs.** One military plus one civilian unit per tile, explicit end-turn blockers that jump to their cause, and inputs that are either applied at once or rejected with a visible reason.
- **A map that reads well and runs smoothly**: chunked PixiJS rendering with a 16.7 ms frame target, the Kenney Hexagon Kit diorama look and flat glyph badges (D5).

For the builder, the architecture answers the failures reported for long agent sessions (`agent-workflow.md` 3.1): small packages that add files instead of editing shared ones, lint-enforced module boundaries, a frozen contract layer, generated registries and a CI guard.

---

## 2. Rules

### 2.1 Stack and toolchain

**ARCH-010** The game is a static web application written in TypeScript and built with Vite. The output of `npm run build` is a directory of static files (`dist/`) that runs from any static host and from any sub-path (`base: './'`). There is no server component. This is the user's "HTML only if achievable" (decision 12, ruling D1, ADR-0001).

**ARCH-020** Every dependency is pinned to the exact version in Table 2.1 (no `^` or `~`), and `package-lock.json` is committed. CI uses Node.js 26 LTS (`.nvmrc` contains `26`); `package.json` declares `"engines": { "node": ">=24" }`. Adding, removing or upgrading a dependency requires an ADR (`agent-workflow.md` 3.6). A pin is only ever moved to a release at least 14 days old.

**Table 2.1: dependencies (verified on the npm registry on 2026-11-30)**

| Package | Pin | Kind | Licence | Why |
|---|---|---|---|---|
| typescript | 6.0.3 | dev | Apache-2.0 | `strict` types for a large rules engine changed by many agents. typescript-eslint 8.73 requires `<6.1`; TypeScript 7 has no compiler API yet (`engine-art.md` 1.2) |
| vite | 8.3.8 | dev | MIT | Dev server, production build, Web Worker bundling, `import.meta.glob` for data files; text configuration only |
| pixi.js | 8.23.0 | runtime | MIT | Batched WebGL map renderer with a Canvas fallback (`preference: ['webgl', 'canvas']`); WebGPU is not used (experimental) |
| preact | 11.2.0 | runtime | MIT | JSX DOM interface for 20+ screens; text, tooltips, scrolling and accessibility come from the DOM |
| @preact/signals | 2.11.4 | runtime | MIT | Fine-grained UI state; maps onto the controller's version counter (ARCH-830) |
| @preact/preset-vite | 2.10.6 | dev | MIT | JSX transform and HMR for Preact |
| @babel/core | 7.29.13 | dev | MIT | Required peer of @preact/preset-vite 2.10.6 |
| vitest | 5.1.0 | dev | MIT | Unit, property, acceptance, determinism and golden tests in Node |
| @vitest/coverage-v8 | 5.1.0 | dev | MIT | Line coverage gate on `src/rules` (ARCH-960) |
| fast-check | 4.10.2 | dev | MIT | Property tests (hex identities, A* against Dijkstra, random legal command sequences) |
| @playwright/test | 1.65.1 | dev | Apache-2.0 | Browser smoke, end-to-end and screenshot tests |
| eslint | 10.15.0 | dev | MIT | Lint, including determinism bans and import restrictions (ARCH-110) |
| typescript-eslint | 8.73.0 | dev | MIT | TypeScript rules for ESLint |
| prettier | 3.10.1 | dev | MIT | One formatting style; removes formatting noise from agent diffs |
| ajv | 8.20.0 | dev | MIT | JSON Schema (draft 2020-12) validation of `data/rules/**/*.json` in tools and tests (ARCH-740, ADR-0005) |
| @types/node | 24.19.2 | dev | MIT | Types for `tools/` and test code; matches the minimum engine (Node 24) |
| sharp | 0.35.5 | dev | Apache-2.0 | Art build: crop, palette remap, glyph rasterising (`engine-art.md` 3.6) |
| maxrects-packer | 3.0.0 | dev | MIT | Art build: deterministic atlas packing into 2048 x 2048 pages |
| @iconify-json/game-icons | 1.2.4 | dev | CC-BY-3.0 | Glyph index for the art build (ART); shipped glyphs are credited (D5) |
| @fontsource/cinzel | 5.3.0 | runtime | OFL-1.1 | Heading font, self-hosted (no network calls in tests) |
| @fontsource-variable/inter | 5.3.0 | runtime | OFL-1.1 | Body font, self-hosted |

Not used, by decision: React, any state-management library, pixi-viewport, @pixi/sound, howler, simplex-noise (map noise is our own integer noise, ARCH-610), tsx or ts-node (Node 24+ runs TypeScript directly, ARCH-040), fake-indexeddb (persistence is tested through an in-memory store and in Playwright, ARCH-680), json-schema-to-typescript, any ESLint plugin beyond typescript-eslint.

**ARCH-030** TypeScript configuration (shared `tsconfig.base.json`): `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `noEmit`, `module: "preserve"`, `moduleResolution: "bundler"`, `target: "ES2022"`, `skipLibCheck`. Three projects extend it:

| Project | Includes | `lib` / `types` |
|---|---|---|
| `tsconfig.pure.json` | `src/core`, `src/data`, `src/rules`, `src/ai` | `["ES2023"]`, `types: []` (no DOM, no Node) |
| `tsconfig.app.json` | `src/host`, `src/client` | `["ES2023", "DOM", "DOM.Iterable"]`, `jsx: "react-jsx"`, `jsxImportSource: "preact"` |
| `tsconfig.node.json` | `tools`, `tests`, root config files | `["ES2023", "DOM"]`, `types: ["node"]`, `jsx: "react-jsx"`, `jsxImportSource: "preact"` (client unit tests) |

`erasableSyntaxOnly` forbids enums, namespaces and parameter properties; use string-literal unions and plain objects. `verbatimModuleSyntax` requires `import type` for type-only imports.

**ARCH-040** Internal imports use the package.json `imports` map with explicit `.ts`/`.tsx` extensions, never relative paths that leave a module root (ARCH-110) and never tsconfig `paths`:

```json
"imports": {
  "#core/*": "./src/core/*", "#data/*": "./src/data/*", "#rules/*": "./src/rules/*",
  "#ai/*": "./src/ai/*", "#host/*": "./src/host/*", "#client/*": "./src/client/*",
  "#tools/*": "./tools/*", "#tests/*": "./tests/*"
}
```

Example: `import { hexDistance } from '#core/hex.ts'`. Vite, Vitest, TypeScript (`bundler` resolution) and Node 24+ all resolve this map, so `tools/*.ts` run directly with `node tools/sim.ts` (Node's built-in type stripping) and import the same rules code the browser runs.

**ARCH-050** Code style: named exports only (default exports only in config files); file names `camelCase.ts`, Preact components `PascalCase.tsx`, unit tests `*.test.ts`, end-to-end tests `*.spec.ts`. Prettier formats everything (`printWidth` 100, single quotes, trailing commas `all`). Comments `TODO`, `FIXME`, `XXX` and `HACK` are lint errors (`no-warning-comments`); unfinished work is left out and listed in the PR, never stubbed (`agent-workflow.md` 3.1).

### 2.2 Repository layout and npm scripts

**ARCH-060** The repository layout is Table 2.2. A file belongs in exactly one of these places; a work package that needs a new top-level directory needs an ADR.

**Table 2.2: logical game repository layout** (source and npm tooling live under `game/`; canonical plans, specs and progress stay at `plan/repo/docs/`; GitHub configuration lives at the checkout root)

```
/
├── AGENTS.md, CLAUDE.md (one line: @AGENTS.md), REVIEW.md, README.md, CREDITS.md, LICENSE
├── package.json, package-lock.json, .nvmrc, .gitattributes, .editorconfig, .prettierrc.json
├── tsconfig.base.json, tsconfig.pure.json, tsconfig.app.json, tsconfig.node.json
├── vite.config.ts, vitest.config.ts, playwright.config.ts, eslint.config.js, index.html
├── .github/  workflows/ci.yml, workflows/nightly.yml, workflows/weekly.yml, pull_request_template.md,
│             PULL_REQUEST_TEMPLATE/devin_pr_template.md (identical copy), CODEOWNERS
├── .agents/skills/<name>/SKILL.md      start-wp, run-checks, update-goldens, add-ruleset-entry, visual-check, finish-wp
├── docs/
│   ├── plan/overview.md                 vision, milestones, glossary, scale-factor table
│   ├── design/<system>.md               the rulebook (README.md lists the files)
│   ├── architecture.md                  this file
│   ├── adr/NNNN-kebab-title.md          decisions (Nygard); never deleted, superseded instead
│   ├── workpackages/WP-NNN-slug.md, index.json
│   ├── progress/STATUS.md, progress/log/WP-NNN.md
│   └── playtest/PT-n.md                 human checkpoint reports (test strategy is docs/design/testing-balance.md)
├── data/
│   ├── rules/manifest.json              ruleset version and file list
│   ├── rules/<file>.json                game content and numbers (Table 3.7)
│   ├── rules/constants/<prefix>.json    named constants of one design document (prefix in lower case: city.json)
│   ├── schema/<file>.schema.json        JSON Schema per rules file; common.schema.json; effects/<kind>.schema.json
│   ├── schema/_generated/               composed schemas (ARCH-190)
│   └── i18n/en/<area>.json              English strings, one file per area (ui, units, techs, ...)
├── art/manifest.json, art/sources.json, art/contact-sheet.png   art build input and review sheet
├── vendor/                              third-party source assets with licence files (Kenney, game-icons, sounds, music)
├── public/assets/                       built atlases (atlas/*.png, *.json), ui-icons.svg, audio/sfx/*.mp3, audio/music/*.mp3
├── src/
│   ├── core/                            pure utilities: hex, rng, fixed-point math, hashing, tables, noise, heap, bitset
│   ├── data/                            ruleset types, ruleset builder (conversion, references), constants access
│   ├── rules/                           the deterministic rules engine (Table 3.1)
│   │   ├── state/  engine/  effects/  api.ts  create.ts
│   │   ├── <system>/                    slice.ts, commands.ts, events.ts, system.ts, selectors.ts, implementation files
│   │   └── _generated/registry.ts
│   ├── ai/                              AI planning (Table 3.1)
│   ├── host/                            controller, AI hosts and worker entry, persistence, settings, perf counters
│   ├── client/
│   │   ├── main.tsx                     browser entry
│   │   ├── boot/                        ruleset loading (import.meta.glob), renderer start, URL options
│   │   ├── state/  render/  anim/  ui/  input/  audio/  debug/
│   └── generated/credits.json           art build output
├── tools/                               Node CLIs (Table 2.3) and tools/lib, tools/tables/<name>.ts, tools/import-dag.json
└── tests/
    ├── unit/<module>/...  property/  acceptance/wp-NNN-<slug>.test.ts  determinism/  golden/<name>.json
    ├── fixtures/ruleset/ (frozen copy of data/rules), fixtures/maps/*.txt, fixtures/saves/vN.civsave, fixtures/states/*.json
    ├── support/                         makeState (ASCII maps), testRuleset, builders, sim helpers
    └── e2e/*.spec.ts, e2e/__screenshots__/
```

**ARCH-070** The npm scripts are exactly those in Table 2.3. Agents run them, never ad-hoc equivalents, and CI runs the same scripts (Table 3.17). Every tool is a TypeScript file under `tools/` run with `node`.

**Table 2.3: npm scripts**

| Script | Command | Purpose and time budget |
|---|---|---|
| `dev` | `vite` | Dev server on port 5173 |
| `build` | `vite build` | Static production build to `dist/`; prints bundle sizes |
| `preview` | `vite preview --port 4173` | Serves `dist/` (Playwright uses it) |
| `gen` | `node tools/gen.ts` | Regenerates every `_generated/` output (ARCH-190), including integer tables |
| `gen:check` | `node tools/gen.ts --check` | Fails if any generated file differs from a fresh run |
| `typecheck` | `tsc -p tsconfig.pure.json && tsc -p tsconfig.app.json && tsc -p tsconfig.node.json` | All three projects (ARCH-030) |
| `lint` | `eslint . && node tools/check-imports.ts` | ESLint plus the import DAG check (ARCH-110) |
| `format` / `format:check` | `prettier --write .` / `prettier --check .` | Formatting |
| `data:check` | `node tools/validate-data.ts` | JSON Schema and ruleset references (ARCH-740, ARCH-750, REG-410), plus shipped content authoring checks (WP-171, ARCH-745, ARCH-780) |
| `content:check` | `node tools/check-content.ts` | content-registry.md's REG-400 and REG-420 (ARCH-745) |
| `test` | `vitest run` | Every Vitest project |
| `test:unit`, `test:property`, `test:acceptance`, `test:determinism`, `test:golden` | `vitest run --project <name>` | One project each (ARCH-930) |
| `golden:update -- --only ruleset` | `node tools/golden.ts --only ruleset` | Validate and regenerate the review snapshot of shipped rules (TEST-140); does not refresh fixtures |
| `coverage` | `vitest run --project unit --project acceptance --coverage` | Line coverage report and gate |
| `golden:update` | `node tools/golden.ts --update` | Rewrites `tests/golden/*.json`; only when the work package says goldens change |
| `sim` | `node tools/sim.ts` | Headless AI-vs-AI batches (ARCH-970) |
| `sim:smoke` | `node tools/sim.ts --games 10 --seed 1 --size medium --civs 4 --max-turns 350 --gate smoke` | PR gate, under 3 minutes. Pre-approved fallback (ruling F2): if 10 full games cannot fit in 3 minutes on the CI runner (Table 3.16), the script runs 4 full games plus 6 games played to turn 100, with the same gate checks (a game stopped at turn 100 is not required to have ended in a victory); only a contract work package switches it on, recording the new command in this row and in testing-balance.md TEST-510 |
| `sim:nightly` | `node tools/sim.ts --games 200 --seed 1000 --gate nightly --report artifacts/sim-report.md` | Nightly balance and pacing gate |
| `bench` | `node tools/bench.ts` | Rules and AI timing benchmarks (ARCH-900) |
| `e2e` | `playwright test` | Smoke flow, end-to-end and screenshot tests |
| `e2e:update` | `playwright test --update-snapshots` | Baseline refresh; human-approved PRs only |
| `art` / `art:check` | `node tools/build-art.ts` / `node tools/build-art.ts --check` | Atlas build; `--check` regenerates and compares hashes |
| `licence:check` | `node tools/licence-check.ts` | Every shipped asset has a `sources.json` entry with an allowed licence (D5) |
| `guard` | `node tools/guard.ts` | The work-package guard (ARCH-200) |
| `replay` | `node tools/replay.ts <file>` | Re-runs a command log against the current build (ARCH-720) |
| `check:fast` | `gen:check`, `typecheck`, `lint`, `data:check`, `content:check`, `test:unit`, `test:property`, `test:acceptance` in sequence | Under 90 s; the agent's inner loop |
| `check` | `check:fast`, then `test:determinism`, `test:golden`, `sim:smoke`, `build`, `licence:check`, `art:check` | Under 8 min; required before a PR is marked ready |
| `golden:diff` | `node tools/golden.ts --diff` | Prints the per-round hash and summary differences against `tests/golden/*.json`; its output goes in every PR that changes goldens (TEST-330) |
| `fixtures:ruleset` | `node tools/fixtures.ts --refresh-ruleset` | Copies `data/rules` into `tests/fixtures/ruleset/` (lane G content packages only, ARCH-940) |
| `fixtures:states` | `node tools/fixtures.ts --make-states` | Regenerates `tests/fixtures/states/*.json` from the recipes (TEST-210) |
| `scenario-coverage` | `node tools/scenario-coverage.ts` | Checks that every design document's section 9 scenario has an acceptance test (TEST-270) |
| `mapcheck` | `node tools/mapcheck.ts` | Map-generation batch and acceptance checks (MAP-900, TEST-750) |
| `build:e2e` | `vite build --mode e2e --outDir dist-e2e` | The e2e build: bundles fixtures and the fixture ruleset and enables `fixture=` and `ruleset=` (TEST-840, ARCH-880) |
| `preview:e2e` | `vite preview --outDir dist-e2e --port 4174` | Serves `dist-e2e/` for every Playwright spec except the smoke test (TEST-840) |
| `vendor` | `node tools/vendor-assets.ts` | Downloads and verifies the third-party assets of `art/sources.json` into `vendor/` (ART-510); `-- --pin` records hashes |
| `audio` | `node tools/transcode-audio.ts` | Encodes `vendor/` audio to the shipped MP3 files with ffmpeg (ART-990); outputs are committed and CI never runs it |

### 2.3 Modules and import boundaries

**ARCH-090** The source is split into the modules of Table 3.1. Each module has one responsibility and a fixed list of modules it may import. The module dependency graph is a DAG:

```
core ──► data ──► rules ──► ai ──► host ──► client/{state, anim, render, audio, input, ui, debug, boot}
  └───────┴─────────┴────────┴───────┴──► tools (no client), tests (Table 3.1; tests/e2e drive the browser)
```

Inside `client`, the order is `client/state` (shared UI signals) < `client/anim` < `client/render`; `client/state` < `client/audio`; `client/state` < `client/input`; `client/ui` may import `state`, `anim`, `input` and `audio`; `client/debug` and `client/boot` may import every client module. `client/render` and `client/anim` never import `client/ui`. `ai` never imports `host` or `client`. `rules` never imports `ai`, `host` or `client`. `core` imports nothing. Table 3.1 lists every module with its allowed imports; `tools/import-dag.json` is the machine-readable copy.

**ARCH-100** Inside `rules`, the order of Table 3.1b is a total order of systems: a system may import **values** (functions, constants) only from systems earlier in the order and from `rules/state`, `rules/engine` and `rules/effects`. Any rules file may `import type` from any system's contract files (`slice.ts`, `commands.ts`, `events.ts`), and any system may read any slice of `GameState` directly through those types. `rules/api.ts` and the values exported by `rules/_generated/registry.ts` sit above every system; no file inside `rules` imports them, except that any rules file may `import type` from the registry (types such as `Command`, `GameEvent` and `GameState` are erased at run time). Other systems' logic is reached through their `selectors.ts` (pure reads) or through events and reactions (ARCH-440).

**ARCH-110** The boundaries are enforced in CI, not by convention:

1. `tools/check-imports.ts` resolves every import specifier in `src/`, `tools/` and `tests/` to a module (Table 3.1) and fails with `ERROR <file>: <from> may not import <to>` when the edge is not in `tools/import-dag.json`, when a relative import leaves its module root, or when the value-import graph between rules systems breaks the order of ARCH-100.
2. ESLint `no-restricted-imports` blocks `#client/*`, `#host/*` and `#ai/*` inside `src/core`, `src/data` and `src/rules`, and `#client/*`, `#host/*` inside `src/ai`.
3. In `src/core`, `src/data`, `src/rules` and `src/ai`, ESLint bans what breaks determinism (ARCH-580): `no-restricted-properties` on `Math.random`, `Math.pow`, `Math.exp`, `Math.expm1`, `Math.log`, `Math.log1p`, `Math.log2`, `Math.log10`, `Math.sqrt`, `Math.cbrt`, `Math.hypot`, `Math.sin`, `Math.cos`, `Math.tan`, `Math.asin`, `Math.acos`, `Math.atan`, `Math.atan2`, `Math.sinh`, `Math.cosh`, `Math.tanh`, `Math.asinh`, `Math.acosh`, `Math.atanh`, `Math.fround` and `String.prototype.localeCompare`; `no-restricted-globals` on `Date`, `performance`, `crypto`, `Intl`, `setTimeout`, `setInterval`, `queueMicrotask`, `requestAnimationFrame`, `window`, `document`, `navigator`, `localStorage`, `indexedDB`, `fetch`, `console`; `no-restricted-syntax` on the `**` operator, `for...in`, and `async` functions.
4. In `tests/`, `no-restricted-syntax` bans `.only`, `.skip`, `.todo` and `.fails` on `test`, `it` and `describe` (`agent-workflow.md` 3.1).

**ARCH-120** Each rules system lives in `src/rules/<system>/` with this fixed file set:

| File | Content | Changed by |
|---|---|---|
| `slice.ts` | The system's `GameState` slice interface(s) and its slice key (Table 3.6) | contract WPs only |
| `commands.ts` | The system's command interfaces (Table 3.9) and their union `<System>Command` | contract WPs only |
| `events.ts` | The system's event payload interfaces (Table 3.10) and their union `<System>Event` | contract WPs only |
| `system.ts` | The `SystemModule` value wiring handlers, reactions, round steps, blockers, invariants and initialisation (ARCH-430) | the system's lane |
| `selectors.ts` | Pure read functions over `(state, ctx)`: values and `Breakdown`s for the UI, the AI and other systems | the system's lane |
| other `*.ts` | Implementation | the system's lane |

The contract WP of milestone M0 creates `slice.ts`, `commands.ts` and `events.ts` for **every** system from sections 3.6, 3.9 and 3.10 of this document, so that later work packages implement behaviour without touching shared types. A design document's "Contract additions" list must be fully merged into this document before the first rules work package of its system starts; a merged list may stay in the design document as a record, and any item not yet merged is an unresolved request (ruling E22). Every list written up to 2026-12-02 is merged into this revision of version 1: the M0 contract WP builds the merged types with `CURRENT_SCHEMA_VERSION = 1`, and ARCH-690's increment applies from the first contract change to `GameState` after M0 merges, because no save exists before then.

**ARCH-130** `src/ai` is split into the sub-modules of Table 3.1 (`ai/plan.ts` entry, `view`, `maps`, `strategy`, `settle`, `cities`, `builders`, `explore`, `tactics`, `naval`, `research`, `policy`, `religion`, `greatpeople`, `trade`, `diplomacy`, `citystates`, `barbarians`, `freecities`, `memory`, `difficulty`, `debug`). AI code imports `rules` only through `#rules/api.ts`, the systems' `selectors.ts` files and contract types; it never imports a system's implementation files.

**ARCH-140** `src/host` owns everything stateful and environmental that is not rendering: the `GameController` (authoritative state, dispatch, event bus, undo, autosave trigger), the `AIHost` interface with `WorkerAIHost` and `SyncAIHost`, the worker entry `ai.worker.ts`, persistence (`SaveStore`, `IdbSaveStore`, `MemorySaveStore`, gzip codec, migrations runner, file export and import), settings (localStorage behind try/catch) and performance counters. `host` uses DOM and Worker APIs but no Preact and no PixiJS, so `tools/sim.ts` and the Node tests can use it with `SyncAIHost` and `MemorySaveStore`. `AIHost` also creates games, so map generation never blocks the main thread. The worker protocol (`src/host/workerProtocol.ts`):

```ts
export type ToWorker =
  | { type: 'init'; rulesetRaw: Record<string, unknown>; rulesetHash: string; debug: boolean }
  | { type: 'create'; requestId: number; setup: GameSetupInput }
  | { type: 'plan'; requestId: number; state: GameState }      // plans from state.meta.activeCiv while phase === 'ai'
  | { type: 'suggest'; requestId: number; state: GameState; city: CityId }   // "Suggest layout" (DIST-960, UI-440)
  | { type: 'cancel'; requestId: number };
export type FromWorker =
  | { type: 'ready'; rulesetHash: string }
  | { type: 'created'; requestId: number; state: GameState; mapLog: MapGenLog }
  | { type: 'batch'; requestId: number; civ: CivId; commands: Command[]; hashAfter: string; planMs: number; debug: AIDebugInfo | null }
  | { type: 'suggested'; requestId: number; pins: LayoutSuggestion[] }
  | { type: 'done'; requestId: number; hashAfter: string }
  | { type: 'error'; requestId: number | null; message: string; stack: string };
export interface LayoutSuggestion { tile: TileIndex; kind: DistrictTypeId | WonderId }
export interface AIHost {
  create(setup: GameSetupInput): Promise<{ state: GameState; mapLog: MapGenLog }>;
  plan(state: GameState, onBatch: (b: Extract<FromWorker, { type: 'batch' }>) => void): Promise<void>;
  suggestLayout(state: GameState, city: CityId): Promise<LayoutSuggestion[]>;   // ai.md planCity, "no focus" weights
  cancel(): void;
}
export interface AIDebugInfo {        // ai.md table 3.20 (AI-950); each layer's content is fixed there
  civ: CivId;
  strategy: Record<string, unknown>;  // focus and scores, posture, plannedWar, motivation terms, denialTarget
  operation: Record<string, unknown> | null;
  settle: Record<string, unknown>;    // 10 best sites with terms; settleTargets
  danger: number[];                   // heat map, one value per TileIndex
  influence: number[];
  plans: Record<string, unknown>;     // cityPlans as ghost pins with scores
  production: Record<string, unknown>;
  research: Record<string, unknown>;
  tactics: Record<string, unknown>;
  log: { command: Command; reason: I18nKey }[];   // refused commands with reasons
}
```

`suggestLayout` runs on a copy of the state and never changes the authoritative state; `SyncAIHost` runs the same function in-process. `createGame` returns the `MapGenLog` beside the state (ARCH-490) so that the debug API can expose it (Table 3.15); the log is never stored in `GameState`. Production builds never compute `AIDebugInfo`.

The WP-023 debug protocol slice adds a one-time worker `init` carrying the built ruleset and debug flag to the shipped single-batch worker. A subsequent `plan` carries the current state and optional `autoplayCiv`; its reply carries `debug: AIDebugInfo | null`. Diagnostics are not hashed or persisted. The controller publishes only diagnostics belonging to a validated, hash-matching batch. Debug-enabled development and e2e builds expose the WP-021 overlay panel and its `getAI()` read.

**ARCH-150** `src/client` is the browser presentation: `state` (shared Preact signals), `render` (PixiJS map), `anim` (animation queue and display state), `ui` (Preact screens, tooltips, notifications, turn summary, i18n), `input` (keymap, routing, map modes), `audio` (Web Audio engine), `debug` (`window.__game`, overlays). Client code reads game state only through rules selectors on the controller's current state and changes it only by dispatching commands through the controller.

### 2.4 Parallel work: lanes, hot spots, generated registries

**ARCH-160** (ADR-0008) Work packages are assigned to the lanes of Table 3.2. A lane owns a set of paths; at most one work package per lane is in progress at a time, and a work package changes only paths its lane owns plus the files its work-package document lists under "Owns" (D7, `agent-workflow.md` 3.5).

**ARCH-170** The files in Table 3.3 are hot spots (contracts). Only work packages of type `contract` change them, one at a time, and every such change updates this document in the same pull request. A non-contract work package that needs a contract change stops with `NEEDS HUMAN: contract change: <file>: <reason>`.

**ARCH-180** Parallel work adds files instead of editing shared ones. Wherever many work packages contribute entries to one list (systems, commands, events, effect kinds, migrations, constants, strings, screens), each contribution is its own file in a known directory, and `npm run gen` composes the list into a generated file (Table 3.4).

**ARCH-190** Generated files live in directories named `_generated/`, start with the line `// GENERATED by tools/gen.ts: do not edit`, are committed, are marked `linguist-generated` in `.gitattributes`, and are rebuilt only by `npm run gen`. CI runs `gen:check`. `tools/gen.ts` is deterministic: inputs are read in sorted path order and outputs are byte-identical across runs and platforms (LF line endings, sorted keys).

**ARCH-200** The guard job (`tools/guard.ts`) reads the work-package ID from the branch name `wp/WP-NNN-slug` and fails the PR when: a changed path is outside the package's `owns` list in `docs/workpackages/index.json`; a file under `tests/acceptance/`, `tests/golden/`, `tests/e2e/__screenshots__/` (TEST-870) or `tests/fixtures/saves/` (never edited, TEST-230) that exists on `main` is modified or deleted without the human label `test-change-approved`; a hot-spot file (Table 3.3) changes in a package whose type is not `contract`; the diff adds, inside `src/`, `tools/` or `tests/`, the text `TODO`, `FIXME`, `stub`, `not implemented`, `.skip`, `.only` or `test.todo`; an acceptance criterion `WP-NNN-ACn` of the package does not appear in any test title; `package.json` dependencies change without a new ADR file in the same diff; or the changed-line count, excluding `data/`, `_generated/`, `tests/` and `public/assets/`, exceeds `MAX_CHANGED_LINES` (D7). Each failure prints one line `ERROR guard: <reason>`.

### 2.5 Numbers, IDs and the Breakdown type

On the initial multi-package implementation branch, CI runs lint and guard acceptance tests but does not apply the single-package diff guard to the combined branch. On other PRs the guard maps `game/` paths to package ownership paths, `plan/repo/docs/` to `docs/`, and uses checkout-root GitHub paths as written.

Core callers use `sortedKeys(record, 'numeric')` for numeric ID records and the default code-unit order for string IDs. The integer table generator lives in `tools/tables/generate.ts`; the shared generator will call it when the registry is introduced.

**ARCH-210** Every yield, stockpile, cost, progress value and other economic quantity in `GameState`, in the converted ruleset and in rules code is an integer number of **tenths** (type `T10`): `+2 science` is stored as `20`, a 0.5 adjacency as `5`, a 65-production Settler as `650` (ruling D3, ADR-0003). Quantities that are naturally integers stay plain integers and are not scaled: hit points, combat strength, experience, population, counts, turns, tile distances, ranges, envoys, era score, religious pressure and war-score points. Movement is stored in quarter movement points (type `Q4`, 1 MP = 4) so that road costs of 0.5 and 0.25 MP stay integers. Percentages are integer percent (type `Pct`, `25` = 25%).

**ARCH-220** All arithmetic on game numbers uses integers and the helpers of `src/core/fixed.ts`: `idiv(a, b)` (floor division, exact for safe integers), `mulDivFloor(a, b, c)` = `floor(a × b / c)`, `pctOf(x, pct)` = `floor(x × pct / 100)`, `roundHalfUp(a, b)` = `floor((2a + b) / 2b)` for `b > 0`, `round5T10(x)` (round a tenths value to the nearest multiple of 50 tenths, halves up, implementing `round5`), `clamp`, `isqrt` (integer square root by Newton iteration) and `ipow(base, exp)` (integer power by repeated multiplication). Every intermediate product stays below 2^53; `fixed.ts` asserts this when `ctx.options.checkInvariants` is true. A rule that divides or applies a percentage floors at the point its design document names (D3).

**ARCH-230** Entity IDs (cities, units, trade routes, proposals, deals, great works) are positive integers allocated from `state.meta.nextId`, shared by all entity kinds, incremented on every allocation and never reused. Civilisation IDs are the index into `state.civs`, assigned at game creation in this order: the majors in `setup.players` order (0 to 3; CivId 0 is the human seat, and an AI-controlled major in a spectator game, VIC-105), the city-states, the Free Cities civilisation, the barbarian civilisation (last). Tiles are addressed by `TileIndex = row × width + col` in odd-r offset storage (ARCH-260).

**ARCH-240** Content IDs are strings of the form `category.name` from `content-registry.md` (REG). In TypeScript they are template-literal types (`type UnitTypeId = \`unit.${string}\``, Table 3.5), one per REG-040 prefix, so a literal of the wrong category does not compile. Ruleset JSON stores IDs only; display names and descriptions come from the derived i18n keys (ARCH-780). No content ID is renamed without a save migration (ARCH-690).

**ARCH-250** Every number shown to the player is computed as a `Breakdown` (Table 3.5): a unit, a total and an ordered list of labelled parts whose values sum exactly to the total. Percentage parts carry the already-floored contribution; a cap or minimum appears as an explicit `clamp` part. Labels are i18n keys with parameters, never rendered text, and each part names its source (`EffectSource`) where one exists, so the tooltip can link to the Civilopedia. Selectors that the UI shows return `Breakdown`s; the same selectors feed the AI, so the player and the AI see the same numbers.

**ARCH-260** Hex conventions (ADR-0004): pointy-top hexes; storage in odd-r offset coordinates (odd rows shifted right by half a hex); all algorithms in axial coordinates `(q, r)` with `s = -q - r`. Conversions: `q = col - (row - (row & 1)) / 2`, `r = row`; `col = q + (r - (r & 1)) / 2`, `row = r`. Directions `Dir` 0 to 5 are East `(+1, 0)`, North-east `(+1, -1)`, North-west `(0, -1)`, West `(-1, 0)`, South-west `(-1, +1)`, South-east `(0, +1)`; `opposite(d) = (d + 3) % 6`. Distance is `(|dq| + |dq + dr| + |dr|) / 2`. Rings and spirals follow Red Blob Games (ring of radius N starts at `center + dir(4) × N` and walks N steps in each direction 0 to 5; radius N holds `1 + 3N(N + 1)` hexes). The map does not wrap: a neighbour outside `0 <= col < width`, `0 <= row < height` does not exist. Rows run north (row 0) to south. All of this lives in `src/core/hex.ts`; pixel conversions live in `src/client/render/layout.ts` (ARCH-800), because rules never need pixels.

### 2.6 The state model

**ARCH-270** The whole game is one plain-data object of type `GameState` (Table 3.6): JSON-compatible values only (objects, arrays, strings, booleans, `null`, safe integers), no classes, no functions, no `Map` or `Set`, no cycles, no `undefined` and no optional properties (absence is `null`). References between entities are IDs. The root core (`meta`, `map`, `civs`, `cities`, `units`, `stats`, `log`) is defined in `src/rules/state/types.ts`; each system's slice is defined in its `slice.ts`; `src/rules/_generated/registry.ts` composes the full `GameState` type.

**ARCH-280** `GameState` changes only inside `applyCommand` (ARCH-360), which mutates the state object in place. Nothing else writes to it: not the UI, not the renderer, not the AI host, not the worker. The controller hands out the current state typed `DeepReadonly<GameState>` (a recursive readonly type in `src/core/types.ts`).

**ARCH-290** Derived data that is expensive or hot (visible-tile sets, yield caches, adjacency, path caches, AI danger maps) is never stored in `GameState`. It lives in a `DerivedCache` owned by whoever runs the rules (controller, worker, simulation), passed in `ctx.cache`, and it is fully reconstructible: `createDerivedCache(state, rules)` on a freshly loaded state gives the same answers as the cache of a running game. A cache entry is one of two kinds. **Maintained** entries (the visible sets, MAP-970) are updated by their owning system inside the same handler, reaction, round step or settle hook that changes their inputs. **Memoised** entries (tile yields, city yields, adjacency, amenities, path costs) are valid only for the `cache.rev` at which they were computed: the engine increments `cache.rev` before and after every command handler, every reaction, every round step and every settle hook (ARCH-445), so a later step of the same `EndTurn` (for example LOY-400 after steps 5 and 6, or CITY-240's citizen manager after a chop) never reads a value computed before a change. AI-side caches (danger maps, reachability) live in the planner's own cache for one planning state and follow the same rule. A property test (ARCH-960) checks after every round step and every command that each memoised selector equals the value from a fresh `createDerivedCache`.

**ARCH-300** Every collection is iterated in a defined order: arrays in index order; records with integer-like keys (`Record<CityId, …>`, `Record<TileIndex, …>`) in ascending numeric key order through `sortedKeys()` from `core`; records with string keys only through `sortedKeys()` (code-unit order). Every sort comparator is total and ends with an ID tie-break. Arrays documented as sorted in Table 3.6 are kept sorted on every write.

**ARCH-310** `checkInvariants(state, ctx): InvariantError[]` runs the core invariants plus every system's registered invariants (ARCH-430). Core invariants: every number is a safe integer; no `undefined` and no extra keys outside the declared slices; every ID reference resolves (every unit and city belongs to a living civilisation, every city's tile is owned by that city, every unit stands on a tile inside the map), except in these memory and record paths, which may name entities that no longer exist and whose readers must tolerate that: `civs[*].seen` (MAP-955), `ai` (all of it; AI-050 drops stale entries at the AI's next `SetAIMemory`), `greatPeople.claimed[*].city` (GP-030), the keys of `diplomacy.views[*].captured`, `history` (all of it), `eras.civs[*].ages` and `log.entries`; `meta.nextId` is greater than every entity ID; stacking limits hold (UNIT-120 and UNIT-130: on land at most one military and one civilian, religious or great-person unit; on water at most one ship, one embarked military and one embarked civilian unit and at most two units in all; a City Center adjacent to water has one extra slot for one of its owner's ships; all units on a tile belong to one civilisation; Traders are never counted); no negative stockpile (gold, faith, food, culture, science progress); worked tiles are owned by the city and within the work radius; sorted arrays are sorted; `JSON.parse(canonicalJson(state))` deep-equals `state`. Invariants run after every command in tests, in development builds and in simulations, and at every load.

**ARCH-320** Fog of war is part of the state where it is memory and derived where it is current: `Civ.explored` (bitset of tiles ever seen) and `Civ.seen` (last-seen snapshot of explored tiles that are not currently visible) are saved for major civilisations; the set of currently visible tiles is derived (`DerivedCache`, a maintained entry, ARCH-290) and recomputed by the visibility system after every change that can affect it (MAP-970, and the settle pass, ARCH-445). When a tile leaves a major civilisation's visible set, the visibility system writes its snapshot into `Civ.seen`; when it becomes visible, the entry is deleted. City-states, Free Cities and barbarians keep empty `explored` and `seen`.

**ARCH-330** Per-civilisation counters that rules need but cannot derive from the current state (barbarians killed, forests harvested, trade routes ever started, units killed by class) live in `state.stats[civ][key]` as integers. Keys have the form `<system>.<snake_name>` (for example `combat.kills_barbarian`), are written only by the system named in the key, and are documented in that system's design document.

### 2.7 Commands, events and the engine API

**ARCH-340** Every change to the game, by the human, an AI, a city-state, the barbarians or a test, is a `Command`: a plain object `{ type, civ, ...payload }` from the catalogue in Table 3.9, where `civ` is the acting civilisation. The UI and the AI emit the same command objects (D2). The command union is composed from the systems' `commands.ts` files by the generated registry.

**ARCH-350** `validateCommand(state, cmd, ctx): Validation` returns `{ ok: true }` or `{ ok: false, reason, params }` where `reason` is an i18n key and `params` fills it. It never mutates state and never throws for any value of type `Command`, including stale IDs and IDs of other civilisations. A refusal key is `ERR_<TAG>_<NAME>`, where TAG is the owning design document's prefix as its rules write it (`CITY`, `DIST`, `TECH`, `POL`, `REL`, `GP`, `LOY`, `TRADE`, `CS`, `DIP`, `WORLD`, `VICTORY` for victory-flow.md, `TILES` for tiles-improvements.md, and `DEDICATION` or `ERA` for eras-ages.md) or, for the systems `movement`, `units`, `combat`, `turn`, `engine` and `mapgen` and for host persistence, the system name (`MOVEMENT`, `UNITS`, `COMBAT`, `TURN`, `ENGINE`, `MAPGEN`, `SAVE`). A key that a design document names is used exactly as written there, whichever system's validator returns it (for example `ERR_CITY_NOT_ENOUGH_FAITH` from a religion purchase gate). Common checks done once by the engine before the system validator: the game is not ended (`ERR_ENGINE_GAME_ENDED`; `ContinueAfterVictory` and `Debug` are exempt), `cmd.civ` is alive, it is `cmd.civ`'s turn (`meta.activeCiv`) unless the command is listed as out-of-turn in Table 3.9, and every entity ID in the payload exists and, where the table says so, belongs to `cmd.civ`. The UI shows the reason on disabled buttons.

**ARCH-360** `applyCommand(state, cmd, ctx): ApplyResult` validates the command; if invalid it returns `{ ok: false, reason, params }` and leaves the state unchanged (byte-identical). If valid it applies the command, runs reactions (ARCH-440) and the settle pass (ARCH-445) and, when the command is the last civilisation's `EndTurn`, runs `processRound` (ARCH-570); it returns `{ ok: true, events }` with every event in emission order. It is deterministic: the same state, command and ruleset always produce the same resulting state and events.

**ARCH-370** `legalCommands(state, civ, ctx): Command[]` returns a finite, deterministic list of legal commands for `civ` containing at least: every single-step `MoveUnit` and every attack, ranged attack and strike on a target currently in reach; every unit action, order and promotion currently valid; `SetQueue` with each buildable item as a one-item queue for each city (districts and wonders on each valid tile); each valid purchase, tile purchase, research choice, policy, envoy, belief choice, great-person action and pending decision; each diplomacy action valid now with empty deal terms; and `EndTurn` with `force: false` and `true` when valid. Every command in the list passes `validateCommand`. It exists for property tests and AI convenience; the AI is not limited to it.

**ARCH-380** Events (Table 3.10) are plain data objects `{ type, seq, turn, seenBy, ...payload }` describing what changed. The UI, animation, audio, notifications, the turn summary, the event log and the replay react to events; none of them infers changes by diffing states. Event payloads carry IDs, content IDs, tiles and numbers, never rendered text.

**ARCH-390** Systems emit events through `ctx.emit(payload, scope)`, where `scope = { tiles: TileIndex[], civs: CivId[], global: boolean }` names where the event happened and who is directly involved. When the command finishes, the engine sets `seenBy` on every event it emitted: a major civilisation is in `seenBy` when `global` is true, when it is in `scope.civs`, or when any scope tile was visible to it at the start or at the end of the command. `seenBy` is sorted. Emitters put the acting civilisation and every civilisation directly affected (owner of a damaged unit, a city's previous owner, a proposal's recipient) in `scope.civs`. The client animates, sounds and notifies only events whose `seenBy` contains the human (ARCH-850).

**ARCH-400** Events whose catalogue entry has `Log = yes` are appended to `state.log.entries` and kept for `LOG_KEEP_TURNS` turns; the `log` round step prunes older entries. `seq` is a per-game counter (`state.log.nextSeq`) assigned to every event, logged or not.

**ARCH-410** Proposals made to an AI-controlled civilisation (deals, gifts, peace, friendship, pacts, alliances, joint wars) are answered inside `applyCommand` by the acceptance rules of DIP and CS, which read only `GameState` (including the AI memory slice, ARCH-550) and the ruleset. `src/ai` is never called during another civilisation's turn. Proposals to the human become pending `Proposal` records answered by `RespondProposal` on the human's turn; a pending proposal expires, as rejected, when the human ends that turn.

**ARCH-420** Debug and test conveniences that change state (reveal the map, grant a tech, set gold, spawn a unit) are the `Debug` command, accepted only when `ctx.options.allowDebug` is true (development builds with `?debug=1`, tests and tools). Shipped production builds create the context with `allowDebug: false`.

### 2.8 Rules-engine composition: systems, reactions, effects

**ARCH-430** Each system exports one `SystemModule` from its `system.ts`:

```ts
export interface SystemModule {
  id: SystemId;                                   // folder name, Table 3.1b
  order: number;                                  // Table 3.1b; reaction and initialisation order
  commands: { [K in CommandType]?: CommandHandler<CommandOf<K>> };
  reactions: { [K in EventType]?: Reaction<EventOf<K>> };
  roundSteps: { [K in RoundStepId]?: RoundStep };  // Table 3.11; each step has exactly one owner
  blockers: ((state: GameState, civ: CivId, ctx: RulesContext) => Blocker[]) | null;
  invariants: Invariant[];
  effectProviders: EffectProvider[];              // ARCH-460
  itemGates: ItemGate[];                          // ARCH-465
  settle: SettleHook | null;                      // ARCH-445; only the systems of SETTLE_ORDER
  init: ((state: GameState, ctx: RulesContext, gen: MapGenResult) => void) | null;  // ARCH-490 step 7, in `order`
}
export interface CommandHandler<C extends Command> {
  validate(state: Readonly<GameState>, cmd: C, ctx: RulesContext): Validation;
  apply(state: GameState, cmd: C, ctx: RulesContext): void;       // only called after validate passed
  legal(state: Readonly<GameState>, civ: CivId, ctx: RulesContext): C[];
}
export type Reaction<E> = (state: GameState, event: E, ctx: RulesContext) => void;
export type RoundStep = (state: GameState, ctx: RulesContext, scratch: RoundScratch) => void;
export interface Blocker { kind: BlockerKind; hard: boolean; city: CityId | null; unit: UnitId | null; reason: I18nKey }
export type Invariant = (state: Readonly<GameState>, ctx: RulesContext) => InvariantError[];
export type SettleHook = (state: GameState, ctx: RulesContext, pass: SettlePass) => void;
export interface SettlePass { relocate: CivId[] }  // civs passed to ctx.requestRelocation since the last pass; sorted, unique
export type ItemGate = (state: Readonly<GameState>, ctx: RulesContext, city: CityId, item: QueueItem,
  mode: 'queue' | 'purchase' | 'complete') => Validation | 'blocked' | null;
```

`Command`, `CommandType`, `CommandOf<K>`, `GameEvent`, `EventType`, `EventOf<K>` and `SystemId` come from the generated registry (type-only imports, ARCH-100); `RoundStepId` is the union of Table 3.11's step names and `SETTLE_ORDER` the fixed settle order (both in `src/rules/turn/order.ts`); `BlockerKind` is the union of Table 3.11b's kinds and `MapGenResult` and `MapGenLog` are MAP-130's types (all in `src/rules/engine/types.ts`).

`tools/gen.ts` imports every `src/rules/*/system.ts` and fails generation when a command type has no handler or two, a round step has two owners, two systems share an `order`, or a system has a non-null `settle` without being in `SETTLE_ORDER` (or the reverse, once the system exists). A round step or settle hook without an owner yet is generated as a no-op and listed in the `gen` output, so milestones can land system by system.

System modules default-export the system descriptor. A present system must implement every command it owns; commands belonging to a system whose `system.ts` has not landed are typed but not dispatchable. Slice modules can export `createSlices` to register a factory.

**ARCH-440** Reactions are how systems respond to each other without importing each other: after a command handler (or a round step) runs, the engine takes the events it emitted in order and, for each event, calls every system's reaction for that event type in ascending `order`. Reactions may change state and emit further events, which are processed the same way after the current event's reactions (breadth-first). A chain deeper than `REACTION_DEPTH_MAX` generations is an engine error. Eureka triggers, era-score moments, dedication score, city-state quest progress, war score, grievances, counters (ARCH-330), the visibility update for a created unit (MAP-970 call 2; call 1 is movement's direct call to `refreshCiv` after each step of a `MoveUnit`, and call 3 is the settle pass, ARCH-445), victory checks after ownership changes and civilisation abilities are all reactions.

**ARCH-445** **Settle pass.** Some rules run once at the end of every command and every round step, after the state has settled, in an order that is not system order. After the reaction queue of a command handler or of a round step drains, the engine runs the settle hooks in the fixed order `SETTLE_ORDER` (`src/rules/turn/order.ts`):

1. `movement`: `relocateIllegalUnits(state, ctx, pass.relocate)` (UNIT-200) for the civilisations collected since the last pass, in CivId order. A rule that the design documents say calls `relocateIllegalUnits` "at the end of the command or round step" (CITY-145, CITY-880) requests it with `ctx.requestRelocation(civs)` instead of calling it; a rule that places the call inside its own ordered sequence (LOY-510 (4), DIP-300, DIP-430, DIP-900 (13)) calls the export directly at that point.
2. `cities`: the citizen manager (CITY-240) for every city whose inputs changed since the last pass.
3. `visibility`: the refresh of every living civilisation in CivId order with `unit` null (MAP-970 call 3).
4. `diplomacy`: first contact (DIP-030).

Events a settle hook emits get their reactions (ARCH-440) as soon as that hook returns, before the next hook runs. When a pass emitted at least one event or left a relocation request, the engine runs the pass again; it repeats until a pass emits nothing and leaves no request, at most `REACTION_DEPTH_MAX` passes, beyond which it is an engine error (section 5). `createGame` runs it once, after the reactions of the events of its steps 6 and 7 and before `initialVisibility` (ARCH-490, ruling E15). It is never run between the reactions of a single event. `processRound` runs it after the `EndTurn` handler and after each round step; the seenBy test of ARCH-390 uses the visible sets after the last pass.

**ARCH-450** Write ownership: a system writes only its own slice and the core fields that Table 3.6 assigns to it. Changes elsewhere go through (a) exported functions of earlier systems (ARCH-100), (b) the engine helpers in `src/rules/engine/` that every system may call, or (c) events and reactions. The engine helpers:

- `allocateId(state)`.
- `createUnit(state, ctx, spec)` with `spec = { owner, type, tile, cause: UnitCreated['cause'], charges, xpBonusPct, movesBonus, homeCity }`: creates the `Unit` record (HP 100, XP 0, no promotions, order null, `embarked` from the tile, `moves` and `maxMoves` 0) and emits `UnitCreated`. Callers pass `charges` from tiles' `initialCharges` (TILE-610), `xpBonusPct` per UNIT-830 and `movesBonus` per CIV-530 (0 otherwise). The units system's reaction to `UnitCreated` sets `maxMoves` (UNIT-030) and `moves` (UNIT-090) before anything else can act on the unit; the cause `upgraded` keeps the record that UNIT-910 already set.
- `removeUnit(state, ctx, unit, cause, by)`: emits `UnitRemoved`.
- `transferUnit(state, ctx, unit, to, cause)`: changes a unit's owner; used for civilian capture (UNIT-760) and for levied units going to the levier and back (CS-720, CS-740); emits `UnitCaptured` for a capture and `UnitCreated` (cause `levy`) for a levy.
- `transferCity(state, ctx, city, to, how)`: every change of a city's owner (capture, liberation, revolt, joining, cession, return); sets the city and territory owner and emits `CityTransferred`. District and wonder records follow the city through their reactions to that event.
- `removeCity(state, ctx, city)`: after the caller clears the razed city's territory, deletes its record and emits `CityRemoved`; district and wonder reactions remove associated sites and districts.
- `addStat(state, civ, key, delta)` (ARCH-330).
- `addGold(state, ctx, civ, deltaT10, cause)` and `addFaith(state, ctx, civ, deltaT10, cause)`: the only writers of `Civ.gold` and `Civ.faith`, callable by any system (for example UNIT-910 upgrade gold, DIST-650 and TILE-920 loot, TRADE-720 plunder, CS-720 levy price, GP-400 and GP-420 patronage, DIP-630, DIP-680 and DIP-690 transfers and refunds, WORLD-330 sack, the cities gold step and religion's faith step). `cause` is a short text key used in the assertion message only; the helpers emit no event (the caller's own event reports the change). They assert that the result is at least 0, which the caller's validation or formula guarantees.
- `difficultyRow(state, ctx)`: `ctx.rules.difficulties[state.meta.setup.difficulty]`, victory-flow.md's read of the difficulty table (VIC-150, its table 3.15). It lives in `rules/engine` because diplomacy (DIP-940, order 190) and world (WORLD-320, order 200) read it and may not import `rules/victory` (order 220, ARCH-100); victory's `selectors.ts` re-exports it for the UI and the AI.

Culture and science credited by a system that does not own them (DIST-650 and TILE-920 loot, village rewards, great-person grants) are `EffectGranted` grants of kind `culture` (to the culture pool and its lifetime total) and `science` (to the research bank, TECH-310), applied by the culture and tech systems' reactions in the same reaction pass. One-shot grants that content triggers (a village's map reveal, a great person's "80 gold and 1 influence point", the Rationalism finisher's free tech, TECH-600, the only free-tech source, ruling E20) are likewise emitted as `EffectGranted` events and applied by the reaction of the system that owns the affected data.

**ARCH-460** Bonuses that come from content (policies, pantheons and beliefs, wonders, buildings, districts, civilisation and leader abilities, unique units and buildings, techs, dedications and ages, city-state suzerainty and envoy bonuses, great people, great works, natural wonders, difficulty, promotions) are data: each ruleset entry carries `effects: Effect[]` (Table 3.8). `src/rules/effects` collects the active effects for a target (civilisation, city, unit or tile) with `collectEffects(state, ctx, target)`: static effects from the content the state says is active, plus dynamic effects from every system's `effectProviders` (for example loyalty's yield penalty, a golden age, trade-route yields into the origin city, alliance combat bonuses), called in system order. A system computing a modifiable number asks for the effect kinds that apply to it and adds them to its `Breakdown` with the effect's source as the part label; it never checks for a specific policy, wonder or civilisation by ID. Effect providers let a later system modify an earlier system's numbers without an import (ARCH-100).

**ARCH-465** **Item gates.** Conditions on a production or purchase item that a later system owns are its `itemGates` (type in ARCH-430), which the registry collects in system order, as it collects effect providers. The cities system calls every gate, in that order, for an item in city `c`: with mode `'queue'` in CITY-590 (buildable, `SetQueue` validation and `legalCommands`), with mode `'purchase'` in CITY-690 (`PurchaseItem` validation), and with mode `'complete'` at the start of the production step in CITY-670. A gate returns `null` (no objection), `{ ok: false, reason, params }` (modes `'queue'` and `'purchase'`: the command is refused with that reason; mode `'complete'`: the item is removed as CITY-670's "can never complete here") or `'blocked'` (mode `'complete'` only: the item stays queued and does not complete, CITY-670's blocked state). The first non-null answer in system order decides. The initial gates: trade (Trader capacity, TRADE-110 and TRADE-200: refusal `ERR_TRADE_TRADER_LIMIT`, blocked while `n >= capacity`); citystates (a city-state's build list and unit cap, CS-110 and CS-130: refusal `ERR_CITY_NOT_BUILDABLE`, blocked at the cap); religion (Missionary purchase, REL-600: `ERR_REL_NO_SHRINE`, `ERR_REL_NO_MAJORITY`, `ERR_REL_MISSIONARY_CAP`; worship buildings, REL-450). A gate never changes state.

**ARCH-470** Effect kinds and condition kinds are a closed, generated set: each kind is one file `src/rules/effects/kinds/<kind>.ts` (parameter type and application function; conditions in `conditions/<kind>.ts`) plus one schema file `data/schema/effects/<kind>.schema.json`; `gen` composes them (Table 3.4). A rules work package adds the kind its design document needs (add-only, ARCH-170). Behaviour that is not a number or a flag (for example "killing a unit spawns a Builder") is the kind `special` with a `handler` name, implemented as a reaction in the `abilities` system (`src/rules/abilities/handlers/<handler>.ts`). The `abilities` system of order 210 (civilisation special handlers) is unrelated to `Ruleset.abilities`, the tech-unlocked `abl.*` permissions (Table 3.7). Application order inside one `Breakdown` is fixed: (1) base values in the order the owning design document lists them; (2) flat additions in source order (Table 3.8 source kinds in table order, then content ID); (3) one percentage step: all applicable percentages are summed and applied once with `pctOf` to the running total; (4) caps and minimums as `clamp` parts. A design document that needs another order for one number states it in its rule, and the system builds that number with explicit parts.

Condition schemas live in `data/schema/conditions/`. Kind names can be unqualified (such as `special` and `hasDistrict`) or namespaced (such as `yield.flat` and `city.garrisoned`).

WP-108b registers `combat.opponentCommonEnemy { allies }` (DIP-560) and exports `allianceLevel(state, rules, a, b)` through `rules/api.ts` (DIP-555). The condition takes the opponent and a war predicate from the combat context. It is false without a living major opponent at war with both the owner and a listed ally. The query reads alliance progress and rate without advancing the round.

A kind whose runtime is deferred may register only its validation schema with a top-level `$comment` of `deferred-to-WP-NNN`. The generator publishes those owners separately from the runtime registries. Policy adoption checks the deferred owners before spending culture or a free policy, including the finisher if this adoption would complete the tree.

WP-128a registers `influence.flat`, `influence.pct`, `yield.perCityState`, and `city.producing` and adds the whole-count `grant {what: 'envoys', count}` schema alternative. The city-state system owns the grant reaction; other `grant` alternatives keep their previous owners ([ADR 0014](adr/0014-register-envoy-effects.md)).

WP-113a exposes the LOY-800 selectors through `rules/api.ts`. Forecasts return loyalty in tenths and limit citizen-pressure sources to tiles the forecast owner has explored. The lens exposes its city and tile values in whole loyalty and arrow contributions in tenths. `freeCityOffers` reads pending offers in CityId order; `freeCityJoinPreview` computes the offered city's change under the recipient.

WP-126j and WP-126k expose the round-seat successor, district-project production and activity queries, and loyalty's city-garrison predicate through `rules/api.ts` for TEST-490 simulation reporting.

WP-175 exposes `warWearinessAmenityLoss(state, ctx, city)` through `rules/api.ts` for TEST-490. It returns the city's allocated CITY-500 loss in whole amenities after applying the city caps and never changes state.

WP-132a registers the whole-unit `unitCap.flat` effect and the REL constants for Missionaries and Inquisitions. Faith prices round in whole faith before conversion to treasury tenths.

WP-133a activates `purchase.allow` and the existing `city.hasActiveBuilding`, `tile.followsOwnReligion`, and `combat.targetFollowsOwnReligion` condition contracts. WP-133 resolves their targets at purchase, city effect, and combat evaluation time.

WP-134a registers the GP patronage price constants in whole treasury units and the civ-scoped `greatPerson.reserveLastProphet` effect.

**ARCH-480** `RulesContext` is the only channel from the outside world into the rules:

```ts
export interface RulesContext {
  readonly rules: Ruleset;                            // converted, frozen
  readonly cache: DerivedCache;                       // ARCH-290
  readonly providers: readonly EffectProvider[];      // from the registry, in system order
  readonly options: { checkInvariants: boolean; allowDebug: boolean };
  emit(payload: EventPayload, scope: EmitScope): void;  // valid inside handlers, reactions, round steps, settle hooks,
                                                        // init and createGame's step 6 (ARCH-490)
  requestRelocation(civs: readonly CivId[]): void;      // ARCH-445: adds civs to the next settle pass's `relocate`
  observeRevolt?(civ: CivId, religionTipped: boolean): void;
  observeSiteProgress?(civ: CivId, kind: 'district' | 'wonder',
                       source: 'chop' | 'harvest' | 'other', amount: number): void;
}
```

Rules code reads no global state, no clock, no environment and no settings.
TEST-490 simulation observers are optional and do not write to game state or the event log.

WP-176's `observeWar` observes a bilateral war when created, a tile's owner and loot when pillaged, and the Trader owner and plunderer at removal. It reads the active war at each call without changing commands, events, or saves.
WP-177's `observeFaithIncome` reads the completed round faith yield before treasury credit, and `observeReligiousPurchase` reads the executed price quote's discount-floor flag, not the rounded price. Neither hook is used during pricing previews.
WP-178's `observeEnvoyPlacement` reads the previous and new placement totals at the point of assignment so the simulator need not reconstruct war and conquest resets. Its T150 Great Work watch uses the read-only `empireCulture` API for the income denominator.
WP-179 observes the selected AI denunciation eligibility condition and the forced empty-peace acceptance branch only during command application; negotiation previews and human decisions do not emit observations.
WP-180 observes named Great Person eureka attempts when the tech reaction chooses their actual outcome. Its supply snapshots read the same active holder groups as UNIT-950.
WP-181's production observer records fresh round and lump inputs, not the transfer of previously recorded production through progress or overflow.
Revolt observations compare the capped loyalty change with and without the religion term.
Site observations count progress within the site cost; existing overflow carries no source.

**ARCH-490** `src/rules/api.ts` is the public surface for everything outside `rules`: `createGame(setup, rules) => GameState` and `createGameWithLog(setup, rules) => { state, mapLog: MapGenLog }` (the same function, also returning MAP-130's log), `applyCommand`, `validateCommand`, `legalCommands`, `processRound` (exported for tests), `getBlockers(state, civ, ctx)`, `validateSetup(setup, rules)` (VIC-020, from `rules/victory`), `checkInvariants`, `hashState`, `canonicalJson`, `createDerivedCache`, `createContext(rules, options)`, `migrateSave(raw) => GameState`, and every system's `selectors.ts` re-exported under its system name (`selectors.cities.cityYields(state, ctx, cityId)`). The engine functions receive the system list from the generated registry here, so `rules/engine` never imports the registry. `createGame` (`src/rules/create.ts`) runs, in order:

1. `validateSetup(setup, rules)` (VIC-020); the first failure is thrown as a `SetupError`.
2. Random choices (VIC-030): `mapType: 'random'` with `rngFor(seed, 'setup', 'maptype')`, then `civType: 'random'` seats with `rngFor(seed, 'setup', 'civs')`. `meta.setup` stores the resolved setup, which never contains `'random'`.
3. The state shell: `meta` (`schemaVersion`, ruleset version and hash, the resolved setup, `turn = 1`, `phase` per VIC-130 (`'ai'` in a spectator game), `activeCiv = 0`, `nextId = 1`, the stored RNG streams of Table 3.12) and the `Civ` records of the majors in `setup.players` order.
4. `generateMap(setup, majors, rules)` (MAP-130) gives the `MapGenResult`; `state.map = gen.map`.
5. The other civilisations in ARCH-230 order: the city-states selected by CS-060 with `rngFor(seed, 'setup', 'citystates')`, one per `gen.cityStateSites` entry at most (CS-070), then the Free Cities civilisation (LOY-500) and the barbarian civilisation.
6. The starting units of every major (VIC-110, VIC-120) through `createUnit`.
7. Every system's `init(state, ctx, gen)` in ascending `order` (for example CS-080 founds the city-state cities on `gen.cityStateSites`, WORLD-040 copies `gen.naturalWonders` and `gen.villages`).
8. `initialVisibility(state, ctx)` of the visibility system (MAP-990), last; it emits no events. The settle pass after step 7 has already refreshed every civilisation (MAP-970 call 3), so this pass changes nothing in a game built by these steps; it remains the guarantee MAP-990 states.

Only steps 6 and 7 emit events, and together they act as one command handler (ruling E15): the engine collects their events in emission order and, once step 7 has run (so every slice exists), runs their reactions (ARCH-440) and then the settle pass (ARCH-445) exactly as after a command handler, before step 8. This is how the units reaction to `UnitCreated` gives every unit created at setup its `maxMoves` (UNIT-030) and full `moves` (UNIT-090; VIC-110's starting units and CS-080's city-state units), and how every other reaction to a setup event runs (for example MAP-970 call 2 for each created unit). None of these events is delivered: `createGame` returns no events, so none reaches the client, the animation queue, audio, notifications, the turn summary, the AI host or the log, and none takes a `seq`. `createGame` then appends one `GameCreated {seed}` event to `state.log.entries` with `seq` 0 and `seenBy` every major; `log.nextSeq` is then 1. The same setup and ruleset always give the same state and `hashState` (MAP-140).

### 2.9 Turn structure

**ARCH-500** A round is one game turn. Civilisations act one at a time in ascending `CivId` order: the human (player phase), then each living AI major, each living city-state, the Free Cities civilisation and the barbarians (AI phase). `meta.phase` is `'player'` while `meta.activeCiv` is the human, `'ai'` while it is any other civilisation, and `'ended'` once the game is over (ARCH-560). Eliminated civilisations are skipped. A civilisation's turn ends with its `EndTurn` command; `EndTurn` sets `activeCiv` to the next living civilisation, or, for the last one, runs `processRound` (Table 3.11), which ends by starting the next turn with the lowest living CivId active (CivId 0 whenever a human seat exists, because the human's elimination ends the game). In a **spectator game** (VIC-105: no seat has `human: true`, used by simulations, goldens, determinism tests, bench and fixtures) CivId 0 is an AI-controlled major, there is no player phase, `createGame` and step 25 set `phase = 'ai'`, and the AI host keeps planning until `phase = 'ended'` or the calling tool's turn limit.

**ARCH-510** Player phase: the controller applies each human command synchronously on the main thread (`applyCommand`), bumps the UI version signal and passes the events to the animation queue, audio and notifications. The logical state runs ahead of the display. `EndTurn` for the human is refused while a blocker exists (Table 3.11b), except that `force: true` skips blockers whose `hard` flag is false; the end-turn button shows the first blocker and clicking it jumps there (`tech-arch.md` 3.7). Blockers are computed by `getBlockers`, which concatenates every system's `blockers` in `order`. Unit-needs-orders blockers are computed for the human only; units with any standing order never need orders, and Traders need them only under TRADE-170 (VIC-290). When the human ends the turn, the controller first dispatches the human's standing moves, in unit-ID order: `MoveUnit` (cause `goto`) along the remaining path of every `goto` order, then the commands returned by `planAutomation(state, civ, ctx, rng)` from `src/ai/plan.ts` for units with `explore` or `automate` orders (scouting, builder automation, trader route automation, ruling B12); then it applies `EndTurn`. These commands are ordinary commands: validated, logged and replayed. If they create a blocker (for example a village offer), `EndTurn` is refused and the end-turn button shows that blocker. AI civilisations handle their own standing orders inside `planCivTurn`.

**ARCH-520** AI phase, step by step (ADR-0006):

1. The controller applies the human's `EndTurn`; `phase` becomes `'ai'`.
2. The controller calls `AIHost.plan(state, onBatch)` (ARCH-140). `WorkerAIHost` posts a structured clone to the AI worker (one worker for the whole session, holding its own `Ruleset` built from the same raw JSON, ARCH-750).
3. The worker, on its copy, loops while `phase === 'ai'`: it calls `planCivTurn(copy, activeCiv, ctx, aiRng)` from `src/ai/plan.ts`, which decides the civilisation's commands and **applies each to the copy as it goes** (so later decisions see earlier results), ending with `SetAIMemory` and `EndTurn` unless a command ends the game first. After each civilisation it posts `{ civ, commands, hashAfter }` to the main thread.
4. The main thread, for each batch in arrival order, applies every command with `applyCommand` against the authoritative state, which re-validates it. A command that fails validation is skipped and reported (ARCH-530). In development builds and tests, the main thread compares `hashState` with `hashAfter` after each batch.
5. The last civilisation's `EndTurn` runs `processRound` on both copies; the worker stops when `phase` is `'player'` or `'ended'`. The controller then triggers the autosave (ARCH-670). In a spectator game the worker (or `SyncAIHost`) never meets `'player'` and continues into the next round until `'ended'` or the tool's turn limit (ARCH-500).

The human can pan, zoom, select, hover and open every screen during the AI phase; command buttons are disabled with the reason `ERR_TURN_AI_IN_PROGRESS`. Rules validation alone is not enough, because it accepts the out-of-turn commands of Table 3.9 (`SetPin`, `Debug`), and a human command applied to the authoritative state but not to the worker's copy would make the next batch's `hashAfter` differ (ARCH-530). So the controller refuses every human command dispatched while `meta.phase = 'ai'` with `ERR_TURN_AI_IN_PROGRESS` before validation, except `SetPin`, which it queues and applies, in dispatch order, right after the batch that takes `phase` out of `'ai'`; the worker's copy and the authoritative state therefore never diverge. Commands dispatched through the debug API (Table 3.15) go through the same gate.

**ARCH-530** If a batch's command fails validation on the main thread, or the hashes differ, the controller records a `divergence` error (shown in development, sent to `__game.errors`, failing every test), discards the rest of the worker's in-flight results, and requests a new plan from the current authoritative state starting at `meta.activeCiv`. If the worker cannot be created or crashes, the controller switches to `SyncAIHost` for the rest of the session. `SyncAIHost` runs the same loop in-process and is what Node simulations and tests use.

The WP-165 serial browser integration adds immutable delivery groups to asynchronous dispatch results when requested with `includeDeliveries`, and to the autoplay round callback. Each group contains the events of one successfully applied command, in the same order as the existing flattened events. A rejected worker batch publishes no groups. This presentation metadata is not part of game state, worker protocol, command logs, saves, or replay hashes. The browser uses the existing `civEra` selector through the rules facade to select music for the human's era.

**ARCH-540** AI planning is deterministic and bounded by work, never by time: every loop has an iteration or node cap from AI constants, and no decision depends on elapsed time. Each civilisation's tie-breaking and jitter use `rngFor(meta.setup.seed, 'ai', turn, civ)` (ARCH-620), never the stored streams, so planning never changes the game RNG except through the commands it issues. `planCivTurn` reads the state only through `ai/view.ts`, which exposes explored tiles, the civilisation's `seen` memory, currently visible units and cities, public facts (scores, total military strength (`militaryPower`), met civilisations' diplomatic statuses, victory progress and warnings, every AI major's `numbers.denialTarget` (AI-040 (b), AI-850)), the rules selectors AI-040 (a) allows, and the civilisation's own data; city-state, Free City and barbarian AIs use the same view restricted to their sight.

**ARCH-550** The AI memory slice (`state.ai`) holds everything an AI must remember between turns (victory focus, posture, operations, war plans, city district plans, timers). It is written only by `SetAIMemory`, which the AI planner issues once per planned turn just before `EndTurn`, carrying the civilisation's complete new memory record (the human's UI never issues it; the debug `autoplay` does when the AI plays for the human). Diplomacy acceptance rules may read `state.ai[civ].motivation` and `state.ai[civ].plannedWar` (ARCH-410); nothing else in `rules` reads AI memory.

Debug autoplay passes the human seat in the ephemeral rules-context option `autoplayCiv` for planning and batch application only. This permits that seat's `SetAIMemory` and enables its live agenda in planner reads and proposal evaluation (CIV-950), without changing `Civ.isHuman`, the session's human dispatch context, or any saved field. The command log records each autoplay round at its position among human commands, with its resulting hash. Replay runs the same autoplay controller entry point at that position and compares the hash. Logs without autoplay entries retain their existing format and behavior.

**ARCH-560** Ending and continuing: when a victory or the human's elimination or retirement is recorded, `meta.phase` becomes `'ended'` at once; no further civilisation acts and no further round step runs, except that the `history` step runs exactly once (inside `processRound` the engine finishes the current reaction chain, skips the rest of the step and runs step 23; outside `processRound` it runs step 23 right after the command). `victory.resume` records where play would have continued (VIC-610): outside `processRound`, the current `phase` and `activeCiv` with `nextStep = null`; inside it during step `s`, `{ phase: 'player', activeCiv: 0, nextStep: s + 1 }`. `ContinueAfterVictory` (human, alive, after a victory, VIC-720) restores `meta.phase` and `meta.activeCiv` from `victory.resume`; when `nextStep` is not null it then calls `runRoundSteps(state, ctx, nextStep)`, exported by `rules/engine` and called by nothing else, which runs step 2 on the current state into a fresh `RoundScratch` (so items completed earlier in the stopped step count in that round's yields, and step 4's science shortfall, which lived only in the discarded scratch, is not applied again) and then steps `nextStep` to 25 in order, each followed by the settle pass; step 23 updates the round's existing `TurnRecord` (VIC-850) and step 25 starts the next turn. No further victory is awarded (VIC). After the human's elimination or retirement no command except `Debug` is accepted (`ERR_ENGINE_GAME_ENDED`).

**ARCH-570** `processRound` runs the round steps of Table 3.11 in that exact order, each followed by its reactions and the settle pass (ARCH-445); each step processes civilisations in ascending `CivId` order and, within a civilisation, cities and units in ascending ID order, unless the step's row says otherwise. Steps 3 to 12 use the yields computed once in step 2 (`RoundScratch.yields`); nothing completed during the round changes this round's yields, except in a round resumed by `runRoundSteps` (ARCH-560), whose step 2 is rerun on the post-victory state. Design documents fill in each step's rules; they may not reorder steps. A system that needs a new step gets it through a contract change to `src/rules/turn/order.ts` and Table 3.11.

### 2.10 Determinism and randomness

**ARCH-580** `src/core`, `src/data`, `src/rules` and `src/ai` are deterministic (ADR-0002): they never use `Math.random`, `Date`, timers, `Intl`, locale-aware comparison, the `**` operator or transcendental or implementation-approximated `Math` functions (the full ban list is ARCH-110 item 3). Allowed `Math` functions: `floor`, `ceil`, `round`, `trunc`, `abs`, `sign`, `min`, `max`, `imul`, `clz32`. Floating-point numbers may be used in AI scoring and in client code, never in `GameState`, never in rules decisions; AI scores that are compared use only `+ - * /` and comparisons, with ID tie-breaks.

**ARCH-590** Every non-linear curve used by rules or AI is a committed integer table generated at build time by `tools/tables/<name>.ts` (which may use `Math.exp`) into `src/core/_generated/tables.ts`. The initial tables:

| Table | Content | Range |
|---|---|---|
| `COMBAT_BASE_X100` | `round(3000 × e^(d / 25))`: base damage in hundredths for strength difference `d` (UNIT defines how damage is computed from it, including the roll) | `d` = -100..+100; index `d + 100`; outside the range use the end value |
| `AI_POWER_X100` | `round(100 × e^(cs / 12.5))`: the AI strength metric per unit of combat strength `cs` (ruling B11: `power = Σ e^(CS/12.5) × HP/100`) | `cs` = 0..150; above 150 use the value at 150 |
| `POW15_X1000` | `round(1000 × n^1.5)`, used by the policy cost (POL) and food-to-grow (CITY) formulas | `n` = 0..100 |

A design document that needs another curve adds a generator file and names the table in its rule.

**ARCH-600** The random number generator is sfc32 (`src/core/rng.ts`) with a state of four uint32 words. Seeding: `cyrb128(seedString + '|' + streamName)` gives the four words; the generator is then advanced `RNG_WARMUP` times. API: `nextU32(rng)`, `int(rng, lo, hi)` (inclusive, by rejection sampling: no modulo bias), `chance(rng, pct)`, `pick(rng, array)`, `shuffle(rng, array)` (Fisher-Yates, in place), `weighted(rng, weights)`. Each draw mutates the stream state in place. `rngFor(seed, ...keys)` returns a fresh generator seeded from `cyrb128([seed, ...keys].join('|'))`, used for keyed randomness that must not depend on draw order.

**ARCH-610** Randomness is split into the streams of Table 3.12. Stored streams live in `state.meta.rng` and are saved; keyed streams are re-derived from the seed and their keys and are never stored. A system uses only the streams its row lists. Map noise is our own integer value noise in `src/core/noise.ts` (lattice hash with `Math.imul`, fixed-point smoothstep interpolation, octave sums in integers), so map generation is exact on every engine.

**ARCH-620** The seed is a string: the text the player typed, or a random 8-character base-36 string the host draws with `crypto.getRandomValues` when none was typed (the host may use non-deterministic sources; rules never do). `meta.setup.seed` stores it; it is shown and copyable on the setup screen and in the game menu.

**ARCH-630** `canonicalJson(value)` serialises with object keys sorted by code-unit order, no whitespace, integers written by `String(n)`, and arrays in order. `hashState(state)` is `cyrb128(canonicalJson(state))` written as 32 lowercase hex characters. Two states are equal exactly when their hashes are equal (tests treat a hash collision as impossible).

**ARCH-640** Determinism is tested on every PR (`test:determinism`): the same spectator setup (VIC-105) and seed played for 60 rounds by `SyncAIHost` twice gives identical per-round hashes; saving at round 30, loading and continuing gives the same hashes as the uninterrupted run; invariants hold after every command. The comparison of `WorkerAIHost` with `SyncAIHost` (identical hashes for 10 rounds) runs in the e2e job, because Vitest has no worker (section 9, T12). Goldens (`test:golden`) store per-round hashes and summaries for 3 seeds x 100 rounds (ARCH-950).

**ARCH-650** Fog fairness is tested: for an AI civilisation, moving units of other civilisations that are outside its visible set, or changing tiles outside its explored set, does not change the commands `planCivTurn` returns (property test: `PROP_RUNS_FOG` random perturbations per AI major on the fixture state `early-medium-4` on pull requests and on `mid-large-4` nightly, TEST-280 item 9).

### 2.11 Saves and load

**ARCH-660** A save file is gzip-compressed canonical JSON (`CompressionStream('gzip')`, available in browsers and Node 24+) of:

```ts
interface SaveFile {
  format: 'game4x-save';
  schemaVersion: number;          // = state.meta.schemaVersion
  rulesetVersion: string;
  rulesetHash: string;
  buildId: string;                // git short SHA of the build that saved
  savedAt: string;                // ISO-8601 UTC, from the host clock
  name: string;
  gameId: string;                 // host session data, never in GameState (VIC-050); '' from headless callers
  playSeconds: number;            // whole seconds of play (VIC-940)
  state: GameState;
}
```

The exported file extension is `.civsave`.

**ARCH-670** Saves are stored in IndexedDB database `SAVE_DB_NAME`, object store `saves`, records `{ id, kind: 'auto' | 'quick' | 'named', meta: SaveMeta, data: Blob }` where `SaveMeta = { name, civType, leader, turn, savedAt, schemaVersion, rulesetVersion, seed, difficulty, mapSize, gameId, ended, playSeconds }` (`ended`: `meta.phase = 'ended'`) so lists render without decompressing. Record IDs follow victory-flow.md table 3.14 (`auto-<gameId>-<turn>-<tag>-<tabSession>`, `quick`, `named-<gameId>-<savedAt in ms>`). Autosave timing and retention follow victory-flow.md VIC-910 (settings `autosaveInterval` and `autosaveKeep`, the latter defaulting to `AUTOSAVE_SLOTS`, counted across all games); spectator games write none. Quicksave (F5) and quickload (F6) use one `quick` record. Named saves are unlimited. A second store `hallOfFame` holds finished-game records (`HallOfFameRecord`, victory-flow.md table 3.11), keyed by `gameId` (VIC-800). Settings, lesson flags and keybindings are in localStorage under `SETTINGS_KEY`, read and written inside try/catch with defaults on failure. On the first save the host calls `navigator.storage.persist()`; the save screen shows usage from `navigator.storage.estimate()` and offers file export (Safari evicts script storage after 7 days without interaction, `tech-arch.md` 1.4).

**ARCH-680** Persistence is behind `interface SaveStore { list(): Promise<SaveRecordMeta[]>; read(id): Promise<Uint8Array>; write(record): Promise<void>; remove(id): Promise<void> }` with `IdbSaveStore` (browser) and `MemorySaveStore` (Node tests, and the fallback when IndexedDB is unavailable, with a visible "saves will not persist" warning and the export button highlighted). The codec in `src/host/persistence/codec.ts` is `encodeSave(state, name, session?): Promise<Uint8Array>` with `session = { gameId, playSeconds }` (default `{ gameId: '', playSeconds: 0 }`; builds the `SaveFile`, canonical JSON, gzip), `decodeSaveFile(bytes): Promise<{ state: GameState; gameId: string; playSeconds: number }>` (gunzip, parse, `migrateSave`; a missing or malformed `gameId` is returned as `''` and the host draws a new one, VIC-050) and `decodeSave(bytes): Promise<GameState>` (the `state` of `decodeSaveFile`).

**ARCH-690** Schema versions are integers starting at 1 (`CURRENT_SCHEMA_VERSION` in `src/rules/state/version.ts`). Every contract change to `GameState` after the M0 contract WP has merged (ARCH-120) increments it and adds `src/rules/state/migrations/NNNN-<slug>.ts` exporting `{ from: n, to: n + 1, migrate(raw: unknown): unknown }`; `gen` composes the ordered list. `migrateSave(raw)` checks `format`, applies migrations from the file's version up to the current one, then runs `checkInvariants`; it rejects files from newer schema versions with `ERR_SAVE_NEWER`. A ruleset hash different from the current one is allowed (tuning changes numbers) and reported in the load dialog; a content ID in the save that the ruleset lacks fails the load with `ERR_SAVE_UNKNOWN_CONTENT` unless a migration renames it. CI loads `tests/fixtures/saves/vN.civsave` for every past version N and runs invariants and 5 rounds.

**ARCH-700** Load replaces the controller's state with the migrated state, sets `meta.rulesetVersion` and `meta.rulesetHash` to the running build's values, rebuilds the `DerivedCache` from the state, clears the animation queue, cancels any in-flight AI plan, and resumes in the saved phase: a save made during the AI phase (only possible through the debug API) resumes the AI phase at `meta.activeCiv`.

**ARCH-710** Undo: the controller keeps one snapshot (`structuredClone`) taken before each human `MoveUnit`. `undo()` restores it only if the last applied human command was that `MoveUnit` and its events contain none of `TilesRevealed`, `CombatResolved`, `UnitCaptured`, `UnitRemoved`, `VillageEntered`, `CivsMet`, `CityStateMet`, `NaturalWonderDiscovered`, and the stored RNG streams are unchanged. Undo is a controller operation, not a command; one level only.

**ARCH-720** Command logs: the controller records `{ setup, rulesetHash, buildId, commands: Command[] }` for the session (undone commands removed). The debug API exports it; `npm run replay <file>` re-runs it with the current build and reports the first round whose hash differs from the log's recorded hashes. Replays are a development tool and are only guaranteed within one build; the player-facing replay map uses `history` (VIC).

### 2.12 Ruleset loading and validation

**ARCH-730** Game content and numbers live only in `data/rules/**/*.json` (ruling D4, ADR-0005), listed in `data/rules/manifest.json` (`{ "version": "0.1.0", "files": [...] }`). Code contains no game numbers except structural ones (array indices, the 6 hex directions, percent = 100, tenths = 10). Values in JSON are written in the same units as the design documents (whole units, at most one decimal place), and IDs follow REG.

**ARCH-740** Each rules file has a JSON Schema (draft 2020-12) in `data/schema/<file>.schema.json`; shared definitions are in `data/schema/common.schema.json`. Numeric fields reference one of these definitions, which also tell the loader how to convert: `amount` (number, `multipleOf: 0.1`, converted to `T10` by x10), `moves` (number, `multipleOf: 0.25`, converted to `Q4` by x4), `int`, `pct` (integer percent), `id` (pattern `^[a-z]+\.[a-z0-9_]+$`), `idOf:<category>`. A number nested in an array or object (effect and condition parameters, `EffectParam`, Table 3.8) is converted wherever its kind schema marks it `amount` or `moves`, exactly like a top-level field. `npm run data:check` validates every file with ajv in strict mode (`additionalProperties: false` everywhere) and then runs `buildRuleset` on the result; it prints one line per problem: `ERROR data/rules/units.json /unit.warrior/cost: must be multiple of 0.1`.

**ARCH-745** `npm run content:check` (`tools/check-content.ts`) runs the full content-registry checks, in CI (`static` job, Table 3.17) and in `check:fast`: (1) **REG-400** over the records of `data/rules/*.json`: a record without `id`, an `id` that breaks REG-010, two records with one `id`, an `id` whose prefix is not in REG-040, and an `id` with no row in an ID column of content-registry.md section 3 or, for a REG-070 kind, of its owning document's section 3 data tables (ID columns as REG-420 (a) defines them) each fail; and in the other direction every ID in an ID column of content-registry.md section 3 must have a record; (2) **REG-420**, the documentation lint over every `docs/design/*.md`. The tool parses the Markdown tables itself (no new dependency, ARCH-020) and prints one line per problem: `ERROR content <file>[:<line>]: <id or token>: <reason>` (for example `ERROR content data/rules/units.json: unit.Warrior: invalid id`). REG-410 (reference fields resolve) is `buildRuleset`'s reference check, which `data:check` runs (ARCH-750).

WP-171 adds a shipped-only authoring pass to `data:check`: it reuses the catalog lint and belief effect/tag mapping, checks the English names and descriptions defined for each kind of record (including files read by dedicated pickers), and names undocumented unlock IDs. Documented, intentionally unshipped unlock targets remain valid. Shipped items with a `tech` field must still agree with the authored `unlocks` array; the loader names both ends of a missing or inconsistent link. The CLI does not require every planned record to ship or change the browser or simulator ruleset.

**ARCH-750** `buildRuleset(raw: Record<string, unknown>): Ruleset` (in `src/data/ruleset.ts`) is environment-agnostic and is the only way to obtain a `Ruleset`: it converts schema-marked numbers to tenths and quarters (driven by the schema definitions, not by hand-written per-file code, at any nesting depth inside arrays and objects, ARCH-740), freezes the result, checks that every referenced ID exists and has the right category, that every ID is unique, that every unlocking tech exists, that every effect matches its kind's schema, and computes `hash = cyrb128(canonicalJson(raw))`. It also resolves the constant-name strings that design documents allow in place of numbers (for example `"CS.<NAME>"` effect parameters in `city-states.json`, city-states.md table 3.7) to the converted constant values, and sets the fields a design document says `buildRuleset` derives (for example the space components' `baseCost` from `SPACE_COMPONENT_COST`, victory-flow.md table 3.7, and the difficulty effects of victory-flow.md table 3.5). It throws `RulesetError` with the full list of problems. The browser obtains `raw` in `src/client/main.tsx` with `import.meta.glob('../../data/rules/**/*.json', { eager: true, import: 'default' })` and sends the built ruleset with AI worker requests; Node tools read the files with `fs` (`tools/validate-data.ts`). Tests use `testRuleset()` (ARCH-940).

**ARCH-760** Constants: each design document's constants table becomes `data/rules/constants/<prefix>.json` of the form `{ "NAME": { "kind": "amount" | "moves" | "int" | "pct", "value": number } }`. `gen` emits `src/data/_generated/constants.ts` with a typed interface, so rules read `ctx.rules.constants.CITY.SETTLER_BASE_COST` (already converted). A constant is never duplicated between files; a rule that uses another document's constant reads it from that document's namespace. A constant that a design document stores only as a ruleset field (for example culture-policies.md's `UTOPIA_*`, which are fields of `proj.utopia` in `projects.json`) is not repeated in `constants/<prefix>.json` (ruling F5).

The `WATCH` namespace registers cross-document TEST-490 report bands; these values grade observations and do not change simulation rules.

**ARCH-770** The converted `Ruleset` (outline in Table 3.7) includes `order` arrays (ruleset file order) for every content category; rules iterate content in `order`, and the UI lists content in `order` unless a screen specifies another sort.

**ARCH-780** All player-facing text lives in `data/i18n/en/<area>.json` (keys `UPPER_SNAKE`); content names and descriptions use keys derived from content IDs (`unit.warrior` gives `UNIT_WARRIOR_NAME` and `UNIT_WARRIOR_DESC`). Messages use `{name}` placeholders and the ICU plural subset `{n, plural, one {# turn} other {# turns}}` resolved with `Intl.PluralRules` in `client/ui/i18n`. `gen` emits the key union `I18nKey` from all string files; `data:check` checks required shipped content keys (WP-171); it does not check for unused keys. Rules emit keys and parameters only (G10).

### 2.13 Client architecture

**ARCH-790** (ADR-0007 for the art direction) The map is drawn by one PixiJS `Application` (`preference: ['webgl', 'canvas']`, `?renderer=canvas` forces Canvas, `resolution: devicePixelRatio`, `autoDensity: true`, `antialias: false`) into a full-window canvas beneath the DOM interface. Texture atlases are at most 2048 x 2048 pages with `autoGenerateMipmaps: true`. The renderer is organised in the layers of Table 3.13, bottom to top.

**ARCH-800** World coordinates are native render pixels of the art (ART). `client/render/layout.ts` holds the pointy-top layout `{ sizeX, sizeY, originX, originY }` read from `art/manifest.json` (initially `sizeX = 184 / √3 = 106.23`, `sizeY = 53.12`, `engine-art.md` 3.3) and implements `tileToWorld(tile)` (Red Blob forward matrix on axial coordinates) and `worldToTile(x, y)` (inverse matrix, cube rounding, odd-r conversion, `null` outside the map). Picking uses the ground plane only: the clicked tile is `worldToTile(camera.screenToWorld(x, y))`.

**ARCH-810** The map is split into chunks of `CHUNK_SIZE` x `CHUNK_SIZE` tiles. Each chunk holds, in every chunked layer, one PixiJS `Container` per tile row it covers, with `cullable = true`; the layer's parent container sorts the row containers by `zIndex = row x 1000 + chunkCol` so that every tile of a row draws before any tile of the next row (ART-130). Only chunks intersecting the viewport plus a one-chunk margin are attached to the stage; attaching, detaching and culling apply to a chunk's row containers together. A chunk is rebuilt when a `TileChanged`-type event for one of its tiles is played (ARCH-840), at most `CHUNK_REBUILDS_PER_FRAME` chunks per frame, oldest dirty first. Below `STRATEGIC_ZOOM` the renderer switches to the strategic view: flat hex polygons coloured by terrain, owner borders and glyphs, each chunk cached as one texture with `cacheAsTexture()`; the same renderer draws the minimap and the replay map.

**ARCH-820** `Camera` (own class, no pixi-viewport): position in world pixels, zoom clamped to `[ZOOM_MIN, ZOOM_MAX]`, default `DEFAULT_ZOOM`; pan by drag, arrow keys and WASD (rebindable); wheel zoom about the cursor; edge scroll off by default; clamped so at least one map tile stays in view; `centerOn(tile)` and `setCamera(col, row, zoom)` for the debug API. The camera never moves by itself, except to bring a newly selected unit into view when it is off-screen (`tech-arch.md` 3.7).

**ARCH-830** UI state uses Preact signals in `src/client/state/signals.ts`: `gameVersion` (incremented by the controller after every applied command or batch), `selection` (unit, city or tile), `mapMode` (the modes that take clicks, UI-790: `'normal' | 'move' | 'attack' | 'cityStrike' | 'encampmentStrike' | 'pillage' | 'swapUnits' | 'placement' | 'tilePurchase' | 'pin' | 'swapTile' | 'cursor'`, with the mode's parameters), `lens` (the active lens of ui-ux.md table 3.10, or null; lenses are not map modes and consume no pointer events), `openScreen` and its parameters, `modalStack`, `hoverTile`, `settings`. Panels read game data through `useGame(selector)`, which subscribes to `gameVersion` and memoises the selector result per version and arguments; panels never clone or store game state. Each screen is a directory `client/ui/screens/<name>/` with a `screen.ts` descriptor (`{ id, hotkeyAction, component, modal }`); `gen` composes the screen registry, so a UI work package adds a screen without editing a router.

**ARCH-840** Animation (`client/anim`): the controller passes each command's events to the `AnimationQueue`, which turns them into steps (unit move along a path at `ANIM_MS_PER_TILE` per tile, combat lunge and damage numbers, death fade, city founding, border pulse, wonder burst). The renderer draws units from the animation module's display state (display tile, position, HP, visibility), not from `GameState`; tile and city visuals affected by an event change when the queue reaches that event. Animation speed is a setting (1x to 3x, ART-750); `?noanim=1` and the reduce-motion setting make every step instant (ART-760); Esc or Space flushes the queue. An **instant** step blocks 0 ms, skips its glides, lunges and projectiles and stays in the queue, so the display state stays exact; **flushing** completes every queued step, jumping each unit and tile it names to the step's end state (ART-770). Events are never dropped from the queue. The queue never blocks input or rules: it only delays visuals.

**ARCH-850** AI-turn presentation: the queue receives only events whose `seenBy` contains the human. AI playback (ART-750: the human's standing moves dispatched before `EndTurn`, every AI civilisation's turn and `processRound`, up to the human's next `TurnStarted`) plays at `AI_ANIM_SPEED` times the normal speed; its steps are made instant, with every event kept in the queue (ART-765, ART-770), according to the "AI moves shown" setting (all visible, combat only, none); its played blocking time is capped by `AI_ANIM_BUDGET_MS` (ART-810); and its leftover steps are completed when the controller applies the human's first command of the new turn (ART-775). The camera stays where the player left it. When the human's next turn starts, the "Since your last turn" summary lists the AI-phase events seen by the human, grouped by kind, each with jump-to (`_check-completeness.md` G8). Audio plays at most `AI_COMBAT_SOUNDS_PER_SECOND` combat sounds per second during AI playback. Audio in general: `client/audio` subscribes to the controller's events and plays sounds from the event-to-sound table of ART through one `AudioEngine` (one lazily created `AudioContext` resumed on the first pointer or key event; buses master, music, sfx, ui, ambience; voice limit and per-sound cooldown are ART constants, initially 12 voices and 80 ms; music streamed through one `HTMLAudioElement`, `engine-art.md` 3.9). `?noaudio=1` and headless runs use `NullAudioEngine`; unit tests check the table with a recording fake.

**ARCH-860** Tooltips and numbers: every number on screen is rendered by the `<Num>` component from a `Breakdown` (or from a plain integer for counts), which formats it (whole numbers; one decimal for yields and adjacency when fractional, D3) and attaches a tooltip listing the parts with their labels, after `TOOLTIP_DELAY_MS`. Shift+click or the tooltip's "?" opens the source's Civilopedia entry. Every action button is an `<ActionButton action=…>` whose disabled state and tooltip reason come from `validateCommand` on the command the action would dispatch, and whose label shows the hotkey.

**ARCH-870** Input routing (Table 3.14): one `InputRouter` receives every keyboard event and every pointer event that reaches the canvas and offers it, in order, to: a focused text field; the top modal; the open screen; the current map mode; global hotkeys from the keymap. The first handler that consumes the event stops it. Hotkeys and buttons call the same action functions (`src/client/input/actions/<name>.ts`, composed by `gen`: `{ id, labelKey, defaultKeys, available(state, selection), toCommands(state, selection) }`). The default keymap follows `tech-arch.md` 3.10 as specified in UI; every key is rebindable and stored in settings.

**ARCH-880** `client/boot` parses these URL options: `seed=<string>` (new game with that seed), `debug=1`, `noanim=1`, `noaudio=1`, `renderer=canvas`, `locale=pseudo`, `fixture=<name>` and `ruleset=fixture|shipped` (default `shipped`; both only in the development build and the e2e build), `size=small|medium|large`. The **e2e build** (`npm run build:e2e`, Vite mode `e2e`, output `dist-e2e/`) is the production build plus the bundled `tests/fixtures/states/**/*.json` and `tests/fixtures/ruleset/` and the two options above; `dist/` never contains them, and the size gate measures `dist/` (TEST-840). With `debug=1` (and always in tests), `client/debug` installs `window.__game` (Table 3.15). End-to-end tests drive and inspect the game only through this API, real mouse and keyboard input at coordinates from `hexToScreen`, and screenshots; they assert state through `getState()`, not pixels.

### 2.14 Performance budgets

**ARCH-890** The performance budgets are Table 3.16. Each row names how it is measured and whether it gates a PR, the nightly job or the human release check.

**ARCH-900** Rules and AI timings are measured in Node by `npm run bench` (fixed fixture states: early, mid and late game on Large with 4 civilisations) and by `npm run sim` (per-civilisation planning time, `processRound` time, main-thread application time; p50, p95 and max per game). Browser timings are measured by the nightly Playwright performance spec through `__game.perf` (frame times from `requestAnimationFrame`, AI-phase wall time, memory from `performance.memory` in Chromium). Host code measures with `performance.now()`; rules and AI code never measure time.

**ARCH-910** Rendering rules that keep the frame budget (`tech-arch.md` 3.12): no per-frame `Text` creation (yield and resource numbers are atlas glyphs cached per chunk; changing numbers use `BitmapText`); no full redraw on state change, only dirty chunks; no DOM node per tile (DOM only for panels and at most 60 city banners, positioned with one CSS transform per banner per camera change); panels render at most once per animation frame; listeners and caches are released when a screen closes.

**ARCH-920** Memory and size: the AI worker receives the state by structured clone (budget in Table 3.16); `Civ.seen` stores only tiles that left visibility; the event log keeps `LOG_KEEP_TURNS` turns of logged events only; history stores ownership deltas, not full ownership arrays (`_check-completeness.md` G4).

### 2.15 Test architecture

**ARCH-930** Vitest runs in the Node environment with these projects (`vitest.config.ts`): `unit` (`tests/unit/**`), `property` (`tests/property/**`, fast-check with the fixed seed `FC_SEED` and `numRuns` from the test file), `acceptance` (`tests/acceptance/**`), `determinism` (`tests/determinism/**`), `golden` (`tests/golden/**`). Test names cite criterion and rule IDs: `test('WP-033-AC2 DIST-041: campus +1 science per adjacent mountain', …)`. `testing-balance.md` (TEST) holds fixtures, scenarios and balance procedures.

**ARCH-940** Mechanics tests use `testRuleset()`, the frozen copy of the ruleset in `tests/fixtures/ruleset/` (refreshed only by content work packages of lane G), plus inline overrides through `withRules(base, patch)`, so balance changes in `data/rules` never break mechanics tests. Shipped numbers are covered by `data:check` and by a snapshot test that only tuning work packages update. `makeState(rows: string[], options)` in `tests/support` builds a `GameState` from an ASCII hex map (one character pair per tile, odd rows indented by one space, legend in `tests/support/README.md`), placing cities, units and improvements from the options.

**ARCH-950** Golden tests: `tests/golden/<seed>-<size>.json` holds, for seed 1 (Small, 2 civilisations), seed 2 (Small, 3 civilisations) and seed 3 (Medium, 4 civilisations), all on Continents, the hash after each of 100 rounds of a spectator game (VIC-105) played by `SyncAIHost`, plus a summary per 10 rounds (cities, population, techs, policies, units per civilisation). They change only through `npm run golden:update` in a work package that declares golden changes and explains them in the PR (the Factorio CRC pattern, `agent-workflow.md` 3.8).

**ARCH-960** The unit project covers `src/core`, `src/data` and `src/rules` with at least `COVERAGE_RULES_MIN` line coverage on `src/rules` (CI fails below). Property tests cover at least: hex identities (distance to a neighbour is 1; six rotations are the identity); A* path cost equals brute-force Dijkstra on random maps; `canonicalJson` round trip; random command sequences drawn from `legalCommands` keep every invariant and never make `validateCommand` throw; after every command and every round step of such sequences, each memoised `DerivedCache` selector equals the value from a fresh `createDerivedCache` (ARCH-290). The pixel round trip `worldToTile(tileToWorld(t)) = t` is a property in `tests/unit/client/render/layout.test.ts` (TEST-280 item 1), because rules code has no pixels.

**ARCH-970** The headless simulation CLI (`tools/sim.ts`) plays complete spectator games (VIC-105: every civilisation AI-controlled) through `SyncAIHost` and `MemorySaveStore`. Options: `--games N --seed S --size small|medium|large --civs 2..4 --type continents|pangaea --difficulty <id> --max-turns T --gate smoke|nightly|calibration|difficulty|landing --report <md> --json <file> --save-every K`, plus testing-balance.md TEST-400's options (`--only`, `--shard`, `--merge`, `--focus`, `--flags`, `--set`, `--patch`, `--check-invariants`, `--workers`, `--baseline`), whose meanings and gates TEST-400 fixes. Civilisations and seat order are drawn from `rngFor(S, 'sim', gameIndex)`. The report gives wins by civilisation and victory type, victory-turn median and interquartile range, cities, techs, policies and population at turns 50, 100 and 150, first war turn, idle settlers, exceptions, invariant failures and timing percentiles. Gates: Table 3.17 and TEST.

The shipped ruleset loader (`tools/validate-data.ts`) accepts a raw-data edit callback so simulation overrides apply before the same schemas and builder used by `data:check`.

Simulation reports put deterministic gate rows in `gates` and wall-clock gate rows in `timing.gates`; the Markdown report shows both. Smoke and nightly shards collect samples and defer evaluation to the merged batch. The simulation host supplies the optional, read-only `RulesContext.observeRoundTiming` boundary observer; the rules engine emits start/end around `processRound` without consulting the clock or storing timing in game state. The synchronous host can also forward that observer to its planning clone so N22 can exclude projected round processing from minor planning while still measuring the full phase.

**ARCH-980** Playwright runs the smoke test against `npm run preview` (the production build) and every other spec against `npm run preview:e2e` (the e2e build, ARCH-880, TEST-840), in Chromium with SwiftShader WebGL (`--use-gl=angle --use-angle=swiftshader`) inside the official Playwright Docker image of version 1.65.1, at 1280 x 720 and 1920 x 1080. The smoke test: open `/?seed=42&debug=1&noanim=1&noaudio=1`, wait for `__game.ready`, found a city, set production, end 5 turns, save, reload the page, load, compare `hash()`, and assert zero console errors. Screenshot tests load fixtures and use `toHaveScreenshot` with `maxDiffPixels: 200` and `threshold: 0.2`; every UI work package adds named screenshots. The nightly job also runs the performance spec and every screenshot in the pseudo-locale.

**ARCH-990** A coding agent verifies a change in this order (`tech-arch.md` 3.13): Vitest, simulation smoke, dev server, Playwright with fixtures and `hexToScreen` clicks, screenshots it opens and describes, state assertions through `getState()`.

---

## 3. Data tables

### 3.1 Modules

**Table 3.1: modules and allowed imports** (`tools/import-dag.json` is hand-maintained by contract work packages and must match this table)

| Module | Path | Responsibility | May import |
|---|---|---|---|
| core | `src/core/` | `types.ts` (T10, Q4, Pct, Turn, TileIndex, Dir, Axial, RngState), `hex.ts` (offset/axial conversion, neighbours, distance, ring, spiral, line, range), `rng.ts` (sfc32, seeding, `rngFor`), `fixed.ts` (integer math, ARCH-220), `hash.ts` (`cyrb128`, `canonicalJson`), `noise.ts` (integer value noise), `heap.ts` (binary heap), `bitset.ts` (base64 bitsets), `sort.ts` (`sortedKeys`, comparators), `_generated/tables.ts` | nothing |
| data | `src/data/` | `types.ts` (Ruleset interfaces, Table 3.7), `build.ts` (`buildRuleset`), `convert.ts` (schema-driven unit conversion), `refs.ts` (reference checks), `_generated/constants.ts`, `_generated/i18nKeys.ts` | core |
| rules/state | `src/rules/state/` | core `GameState` types, IDs, `version.ts`, core invariants, canonical serialisation, `migrateSave` and `migrations/` | core, data |
| rules/engine | `src/rules/engine/` | `RulesContext`, emit and scopes, the validation pipeline, the reaction loop, the settle pass (ARCH-445), the `processRound` driver and `runRoundSteps` (ARCH-560), engine helpers (ARCH-450), event base types, `MapGenResult` and `MapGenLog` | core, data, rules/state |
| rules/effects | `src/rules/effects/` | effect and condition types, `collectEffects`, application to `Breakdown`s, `kinds/`, `conditions/` | core, data, rules/state, rules/engine |
| rules/<system> | `src/rules/<system>/` | one game system (Table 3.1b) | core, data, rules/state, rules/engine, rules/effects, earlier systems (ARCH-100) |
| rules/api | `src/rules/api.ts`, `src/rules/create.ts`, `src/rules/_generated/` | public engine surface (ARCH-490), `createGame` (calls `mapgen` and every system's `init`), generated registry | everything in rules |
| ai | `src/ai/` | `plan.ts` (`planCivTurn`), `view.ts` (fog-filtered reads), `maps/` (danger, influence), `strategy/` (victory focus, posture, operations, war gates), `settle/`, `cities/` (production, districts plan, tile buying, purchases, citizens focus), `builders/`, `explore/`, `tactics/` (kill planner, positioning, retreat, garrison, city strikes, promotions, upgrades), `naval/` (tier 1 and tier 2), `research/`, `policy/`, `religion/`, `greatpeople/`, `trade/`, `diplomacy/` (proposals, war and peace, deals), `citystates/` (city-state civilisations and envoy placement), `barbarians/`, `freecities/`, `memory.ts`, `difficulty.ts`, `debug.ts` (overlay data) | core, data, rules/api, rules contract types, rules `selectors.ts` |
| host | `src/host/` | `controller.ts`, `types.ts` (controller and host interfaces), `aiHost.ts`, `workerAIHost.ts`, `syncAIHost.ts`, `ai.worker.ts`, `workerProtocol.ts`, `persistence/` (codec, stores, file export and import), `settings.ts`, `perf.ts`, `commandLog.ts` | core, data, rules/api, ai (`plan.ts` only) |
| client/state | `src/client/state/` | shared signals (ARCH-830) | core, data, rules/api, host |
| client/anim | `src/client/anim/` | animation queue, display state, `steps/` per event type | client/state and below |
| client/render | `src/client/render/` | PixiJS application, layout, camera, chunks, layers, strategic view, minimap, picking | client/anim, client/state and below |
| client/audio | `src/client/audio/` | `AudioEngine`, `NullAudioEngine`, event-to-sound table, music playlists | client/state and below |
| client/input | `src/client/input/` | `InputRouter`, keymap, map modes, `actions/` | client/state and below |
| client/ui | `src/client/ui/` | Preact app, `screens/`, `components/` (`Num`, `Tooltip`, `ActionButton`), notifications, turn summary, `i18n/` | client/state, client/anim, client/input, client/audio and below |
| client/debug | `src/client/debug/` | `window.__game`, debug overlays | every module |
| client/boot | `src/client/main.tsx`, `src/client/boot/` | browser entry, ruleset glob, URL options, start-up | every module |
| tools | `tools/` | Node CLIs, `tools/lib/`, `tools/tables/` | core, data, rules/api, ai, host |
| tests | `tests/` | Vitest suites and support; `tests/e2e` is Playwright and imports only types and `tests/support` | everything except client (unit tests of client modules live in `tests/unit/client/` and may import client modules) |

**Table 3.1b: rules systems, in import and reaction order**

| Order | System | Path | Design doc | Behaviour it owns |
|---|---|---|---|---|
| 10 | map | `rules/map` | MAP, TILE | tile queries, terrain, features, resources lookups, rivers, adjacency helpers, territory queries, landmasses; selectors (MAP-040, under TILE-140's names) `isLand`, `isWater`, `isShallowWater` (TILE-120), `isImpassable` (TILE-040), `isPassable`, `isPassableLand`, `isWorkable` (TILE-050), `isCoastal` (TILE-110), `hasFreshWater` (TILE-100), `hasRiver`, `riverBetween` (TILE-030), `riverEdges`, `pathDistances`, `landmassSize`, `baseTileValue` (MAP-540) |
| 20 | mapgen | `rules/mapgen` | MAP | map generation pipeline, start placement, city-state, natural-wonder and village placement, fairness checks; export `generateMap(setup, majors, rules): MapGenResult` (MAP-130; called by `createGame` step 4, ARCH-490) |
| 30 | visibility | `rules/visibility` | MAP | sight, line of sight, visible sets (cache), `explored` and `seen` updates, `TilesRevealed`; selectors `isVisible(ctx, civ, tile)`, `isExplored(state, civ, tile)`, `seenTile(state, civ, tile)`, `visibleTiles(ctx, civ)` (MAP-040, MAP-930 to MAP-960); exports `refreshCiv(state, ctx, civ, unit)` (MAP-970), `revealTiles` (MAP-980), `initialVisibility` (MAP-990), `isLegalCampSite` (MAP-870), `refreshSeenTile(state, ctx, civ, tile)` (MAP-985: when `civ` is a major that has explored the tile and does not see it, replaces `Civ.seen[tile]` with a new MAP-950 snapshot of the tile's current state and emits `VisibilityChanged {civ}` with scope `{ tiles: [], civs: [civ], global: false }`; otherwise changes nothing and emits nothing; never explores a tile, changes a visible set or emits `TilesRevealed`; used by culture-policies.md POL-560's `honorCampAlert`); settle hook (ARCH-445 step 3) |
| 40 | tech | `rules/tech` | TECH | research, costs, catch-up, eurekas and their triggers, Future Tech, a civilisation's era; selectors `researchPath` (TECH-110), `civEra` (ERA-020), `isHalfKnown` and `bestUnitKnownByHalf` (WORLD-030, WORLD-240, CS-020, LOY-520, UNIT-320, UNIT-640, UNIT-650, UNIT-670, UNIT-730) |
| 50 | tiles | `rules/tiles` | TILE | tile yields, improvements, builders and charges, roads, chopping and harvesting, improvement pillage and repair, resource ownership; selectors `tileYield`, `canBuild`, `chopAmount`, `chopBase`, `resourcesOf`, `availableCopies`, `isSource`, `siteValue` (TILE-280, MAP-540); exports `addRoad` (TILE-820), `clearTileForSite` (TILE-780), `removeImprovement` (TILE-570), `placeImprovement(state, ctx, tile, civ, improvement, emit: boolean): ('feature' \| 'improvement' \| 'pillaged')[]` (TILE-565; city-states' placement without a unit, CS-080 and CS-120), `repairImprovementAt(state, ctx, tile): boolean` (TILE-945; every repair, `RepairImprovement` and CS-120), `initialCharges` (TILE-610), `pillageImprovement` (TILE-900) |
| 60 | movement | `rules/movement` | UNIT | movement costs, zone of control, embarking, stacking, pathfinding, `MoveUnit`, `SwapUnits`; exports `stepCost` (TILE-370), `relocateIllegalUnits` (UNIT-200), `moveUnitTo(state, ctx, unit, tile, cost: Q4, cause)` (one step onto an adjacent tile outside `MoveUnit`: spends `cost` (0 for an advance), sets `tile`, `embarked` and `movedTurn`, recomputes `maxMoves` on an embark or disembark (UNIT-030, UNIT-330) and caps `moves`, applies UNIT-760 to the civilians there, calls `refreshCiv` (MAP-970 call 1) and emits `UnitMoved {path: [tile], cause}`; called by combat for UNIT-580's advance, cause `advance`, and for the capture move-in of a `MeleeAttack` on a 0-HP City Center (UNIT-740, UNIT-750), cause `order`, with that `MoveUnit` step's cost (an advance that captures keeps cost 0 and cause `advance`, UNIT-580)); settle hook (ARCH-445 step 1) |
| 70 | units | `rules/units` | UNIT | unit lifecycle, orders, experience, promotions, upgrades, healing, strategic-resource slots, upkeep, civilian capture; exports `gainXp` (UNIT-830), `healUnit` (UNIT-800), `grantPromotionLevel` (UNIT-860), `applyUpgrade(state, ctx, unit, to: UnitTypeId, gold: T10)` (UNIT-910's effects; used by `UpgradeUnit` with UNIT-880's target and price and by city-states.md CS-140's free upgrades with `gold` 0), `setUnitXp(state, ctx, unit, xp)` (debug op `setXp` only, ruling E10: sets `xp` to `clamp(xp, 0, XP_MAX)` and emits `PromotionAvailable` when the level rises, UNIT-840); selector `militaryPower(state, civ)` (units-combat.md section 8; read by VIC, DIP and AI) |
| 80 | combat | `rules/combat` | UNIT | strength `Breakdown`s, `predict`, `resolve`, city and Encampment combat, walls, capture trigger; exports `setCityHp(state, ctx, city, hp)` (sets `City.hp` to an integer from 0 to `CITY_MAX_HP`, changes no other field (`wallHp`, `strikeTurn` and `lastDamagedTurn` stay), emits nothing; WORLD-330's sack and the debug op `setCityHp`, ruling E21) and `initCityDefense(state, ctx, city, wallHp)` (sets `hp` to `CITY_MAX_HP` and `wallHp` to `min(wallHp, the city's UNIT-650 maximum)`, changes no other field, emits nothing; city-states.md CS-080 item 3 and the debug op `setCityHp`, which calls it before `setCityHp`) (both UNIT-735) |
| 90 | districts | `rules/districts` | DIST | districts, placement, adjacency, cost locking, buildings, district pillage and repair, non-victory projects; exports for cities (ARCH-450 (a)): `createCityCenter(state, ctx, city, tile)` (the complete `dist.city_center` of CITY-030 step 3, DIST-010; no event), `placeDistrictSite(state, ctx, city, type, tile): T10` (returns the locked cost; a `SetQueue` site: DIST-270, DIST-280, cost locked by DIST-130, `DistrictPlaced`, DIST-980 (2)), `setSiteProgress(state, ctx, tile, progress: T10)` (DIST-980 (3): sets the site's progress, which the caller computes, CITY-620 steps 4 and 5, CITY-680 lumps, debug op `setItemProgress`; emits nothing and never completes), `completeDistrict(state, ctx, tile)` (DIST-300, `DistrictCompleted`), `completeBuilding(state, ctx, city, building)` (DIST-490's record and `BuildingCompleted`, on production or purchase, CITY-630, CITY-720; building grants do not use it, DIST-495), `completeRepair(state, ctx, tile, building)` (DIST-670, `DistrictRepaired`), `appendBuilding(state, ctx, city, building)` (DIST-497: DIST-490's record without `BuildingCompleted`; city-states.md CS-080 item 2); selectors `districtCost`, `districtCapacity`, `districtPlacements`, `wonderPlacements`, `adjacency`, `adjacencyDelta`, `tileLoss`, `siteScore`, `buildValue` (DIST-930) |
| 100 | wonders | `rules/wonders` | DIST | world wonders: placement, sites, races, refunds; exports for cities (ARCH-450 (a), DIST-990; also the `turn` system's debug ops): `placeWonderSite(state, ctx, city, wonder, tile): TileIndex \| null` (DIST-990 (1), DIST-770, including a moved site; `WonderPlaced`; returns the deleted old site's tile or null, and the caller removes the wonder's queue items pointing there; nothing is locked, a wonder's cost being fixed, DIST-830), `setWonderProgress(state, ctx, tile, progress: T10)` (DIST-990 (2); cities.md CITY-620 step 4, CITY-680 lumps and cities.md's application of the `wonderProduction` grant, GP-760, DIST-780; debug op `setItemProgress`; emits nothing and never completes), `completeWonder(state, ctx, tile): { excess: T10; losses: { city: CityId; wonder: WonderId; refund: T10 }[] }` (DIST-990 (3), DIST-780; `WonderCompleted`, then the wonder's one-time grants as `EffectGranted` (DIST-860), then deletes every rival site with its `WonderLost` (DIST-800); returns `{excess, losses}`, which cities applies: the caller removes the item, adds `excess` to overflow and applies each loss at once, DIST-800). Great people never call these: cities applies the `wonderProduction` grant (GP-760) |
| 110 | cities | `rules/cities` | CITY | founding, territory and borders, citizens, growth, housing, amenities, war weariness, production queue, purchase, specialists, gold economy, upkeep, capture, raze, liberate, capital moves; exports `setPopulation(state, ctx, city, to, cause)` (CITY-385; every population change outside cities, for example WORLD-330 and the debug op) and `createCityStateCity(state, ctx, civ, tile, extraTiles): CityId` (CITY-035; city-states.md CS-080 item 1: CITY-030 steps 2 to 8, no `CityFounded` or `TileClaimed`, ruling E21); settle hook (ARCH-445 step 2) |
| 120 | eras | `rules/eras` | ERA | world era, era score and historic moments, ages, dedications |
| 130 | culture | `rules/culture` | POL | culture pool, policy trees and costs, free policies, great works; selector `greatWorkSlotFor(city)` (POL-820; read by great people GP-910) |
| 140 | religion | `rules/religion` | REL | faith, pantheons, religions, beliefs, pressure and spread, missionaries, Inquisition; export `createCityReligion(state, ctx, city)` (REL-515: the `CityReligion` record with REL-510's values, which REL-500 requires for every city, no event; called by religion's own `CityFounded` reaction and by city-states.md CS-080 item 4); selectors `foundedReligion(civ)` and `majority(city)` (REL-900; read by loyalty LOY-230); item gate (ARCH-465) |
| 150 | greatpeople | `rules/greatpeople` | GP | points, offers, recruitment, patronage, activation, General and Admiral auras |
| 160 | trade | `rules/trade` | TRADE | traders, routes, route yields, trading posts, roads laid by traders, plunder; export `establishTradingPost`; selector `traderNeedsOrders` (TRADE-170; read by the turn system's `unitsNeedOrders` blocker, Table 3.11b); item gate (ARCH-465) |
| 170 | loyalty | `rules/loyalty` | LOY | pressure, loyalty change, revolts, Free Cities, joining |
| 180 | citystates | `rules/citystates` | CS | influence, envoys, bonuses, suzerainty, quests, levies; export `selectCityStates` (CS-060, called by `createGame`); item gate (ARCH-465) |
| 190 | diplomacy | `rules/diplomacy` | DIP | meeting, attitude, grievances, proposals and acceptance rules, deals, treaties, alliances, war and peace, war score; settle hook (ARCH-445 step 4, first contact DIP-030); selectors as diplomacy.md table 3.13 lists them, including DIP-965's planner selectors `wouldAccept(state, from, to, terms): {accept: boolean; reason: I18nKey \| null}`, `isUntrustworthy`, `treaties`, `warRecord`, `closeToVictoryStage`, `attitudeHistory`, `cooldowns`, `massingWarned`, plus `allianceLevel` (DIP-555), `promiseBreaks` (DIP-835) and `agendaStance` (CIV-940); effect provider for the alliance level-3 `combat.strength` with condition kind `combat.opponentCommonEnemy {allies}` (DIP-560) |

The public rules API exposes `promiseBreaks(state, rules, command)` (DIP-835). The selector reads existing promises without validating or dispatching the command; the explicit ruleset supplies the canonical settlement range.

The public rules API exposes the DIP-965 planner queries: `wouldAccept(state, ctx, from, to, terms)`, `closeToVictoryStage(state, rules, civ)`, `isUntrustworthy`, `treaties`, `warRecord`, `attitudeHistory`, `cooldowns`, and `massingWarned`. They do not dispatch commands or write game state; AI-040 governs which facts the planner can use. `militaryPower(state, rules, civ)` is re-exported from the units selector used by diplomacy.

The diplomacy screen reads `relationship`, `attitude`, `dealValue`, `dealSuggest`, `peaceSuggest`, and `warScore` through `rules/api.ts`, without mutating game state.

`tradableItems(state, ctx, viewer, other, mode)` returns both inventories with treasury, item limits and refusal keys, or null before contact. `warPreview(state, ctx, command)` returns a declaration refusal or public consequences from resolving the actual declaration against an isolated copy of the state and visibility cache. Neither selector dispatches to the live game.

The city-state public queries are `warTargets(state, cityState)` (CS-800), `peaceAnswer(state, rules, cityState, civ)` (the CS-830 rejection key or null after the DIP-410 validation gate), and `heldEnvoysBeforeConquest(state, cityState, civ)` (CS-900).

The city-state dashboard reads `envoyTiers`, `influenceRate`, `turnsToNextEnvoy`, `suzerainOf`, `suzerainMargin`, and `levyPrice` through the public rules API, after confirming contact.

`cityStateBonuses(state, ctx, viewer, cityState)` returns tier thresholds, eligible owned cities, current yield additions and the configured suzerain effects with their viewer-specific values and conditions. It returns null for an unmet city-state and does not send envoys or apply effects.

The host exposes `tradeCapacity()` and `routeOptions(trader)` for the human using the public rules API and live visibility context. Route options use current or last-seen city knowledge; commands still validate against authoritative state.

The browser additionally reads `tradeCapacityBreakdown()` and `routeDiagnostics(trader, activeOnly?)`. Diagnostics describe known, met destinations, including observed refusals and valid route yield parts, destination gold, relay legs and trading-post timing. They do not dispatch commands or change the AI's valid-options-only `routeOptions` contract.

The browser's `notificationEvents(events, state, human, cityName, levels?)` read maps delivered events to viewer-visible notification entries. Each entry retains its source sequence and turn, kind and group key, jump target, text and effective level. Sound and urgency flags are metadata; a consumer is responsible for delivery and suppression. The read never dispatches commands or infers events by comparing states.

The Era dashboard uses public rules API selectors for score and thresholds, projected age, countdown, loyalty pressure, lifetime score and the viewer-scoped timeline. Its public moment list omits first-N availability, which depends on undisclosed rivals' achievements.

The Great People dashboard uses `greatPeopleDashboard(state, ctx, viewer)` for banked points, per-turn point sources, recruitment and patronage quotes, and claims. It shares point and price calculations with turn settlement and commands. Only met rivals' point banks are returned; globally announced claims mask unknown owners and name cities from current sight or remembered city centers.

The Religion dashboard uses `religionDashboard(state, ctx, viewer)` for recurring Faith income, religions, prophet points, pantheons and owned-city Faith purchase quotes. The purchase command determines eligibility and cost; otherwise eligible quotes remain available when funds are insufficient. Founder identities, pantheons and prophet points are contact-scoped. Holy City names require ownership, current sight or remembered city centers; follower-city counts cover own and currently visible cities.

WP-112a registers `loyalty.flat` (tenths), `loyalty.pressurePct` (signed percentage), `loyalty.occupationImmune`, `city.acquired` and `city.garrisoned`. The acquisition predicate reads `CityAcquisition.how`; the garrison predicate reads the city owner's land military at the City Center (LOY-210).

| 200 | world | `rules/world` | WORLD | barbarian camps and spawns, tribal villages, natural-wonder discovery |
| 210 | abilities | `rules/abilities` | CIV | `special` effect handlers (ARCH-470) for civilisation, leader and unique abilities and for policies (culture-policies.md POL-540 to POL-570); emits `CampAlerted` (POL-560) |
| 220 | victory | `rules/victory` | VIC | victory conditions, elimination, defeat, warnings, score, history records and markers; export `validateSetup` (VIC-020); its selector `difficultyRow` re-exports the engine helper (ARCH-450), which earlier systems call directly |
| 230 | turn | `rules/turn` | VIC, ARCH | `EndTurn`, `Retire`, `ContinueAfterVictory` (the only caller of `runRoundSteps`, ARCH-560), `Debug`, round steps `begin`, `log`, `advance`, unit-orders blockers; `order.ts` (`ROUND_STEPS`, `SETTLE_ORDER`) |
| 240 | memory | `rules/memory` | AI | the AI memory slice and `SetAIMemory` |

AI operation planning uses the validated `AIOPERATIONS` namespace. Through `rules/api.ts`, `siegeCityStrength` gives a visible city's defence before walls and wounds, wall tier (zero for Steel), and strike strength before ally modifiers. `referenceUnitRoute` returns per-step turn numbers for a hypothetical unit using the viewer's map knowledge; destinations are legal arrival tiles, not hostile City Centers.

### 3.2 Lanes

**Table 3.2: lanes and owned paths** (each lane also owns `tests/unit/<owned module>/**` and the new acceptance test files of its own work packages; contract files of Table 3.3 are excluded from every lane)

| Lane | Name | Owns |
|---|---|---|
| A | Map and military | `src/rules/{map,mapgen,visibility,tiles,movement,units,combat,world}/**` |
| B | Cities | `src/rules/{districts,wonders,cities,loyalty}/**` |
| C | Empire and diplomacy | `src/rules/{tech,eras,culture,religion,greatpeople,trade,citystates,diplomacy,abilities,victory}/**` |
| D | AI | `src/ai/**` |
| E | Map rendering and animation | `src/client/render/**`, `src/client/anim/**` |
| F | Interface, input and audio | `src/client/ui/**`, `src/client/input/**`, `src/client/audio/**`, `src/client/state/**` |
| G | Content and assets | `data/rules/**` (not `manifest.json`), `data/i18n/**`, `tests/fixtures/ruleset/**`, `art/**`, `vendor/**`, `public/assets/**`, `src/generated/credits.json`, `CREDITS.md` |
| H | Infrastructure and contracts | `tools/**`, `tests/support/**`, `tests/determinism/**`, `tests/golden/**` (through `golden:update` only), `tests/fixtures/{maps,saves,states}/**`, `src/host/**`, `src/client/debug/**`, `src/client/boot/**`, `src/client/main.tsx`, `src/rules/{turn,memory}/**`; contract work packages (Table 3.3) |

New effect-kind and condition-kind files (`src/rules/effects/kinds/*.ts`, `conditions/*.ts`, `data/schema/effects/*.schema.json`) may be **added** by work packages of lanes A, B and C; existing ones change only in contract work packages.

### 3.3 Hot spots

**Table 3.3: contract files** (changed only by work packages of type `contract`, ARCH-170)

The WP-155 serial production-contract slice lets the production step drain pending reactions after completing a victory project. It stops before the next city if the reaction chain ends the game (ARCH-560, POL-760). Normal step settlement still runs once after the handler returns.

The WP-156 serial contract slice gives the round runner an optional one-based resume step. The API captures it before the turn command clears `victory.resume`, then runs step 2 into fresh scratch and continues from that step. The host handles AI continuation like an end turn; turn summaries and resumed autosaves use the emitted `TurnStarted`. IndexedDB version 2 adds `hallOfFame` without replacing existing saves; each write and its retention trim share one transaction.

WP-104a makes dispatch and legal-command enumeration enforce CS-160 for city-state seats before calling a command handler. Unit-specific restrictions remain with the command owners (CS-150).

WP-105a enables the existing `civ.noMajorWar`, `civ.eraAtLeast`, `tile.terrain` and `yield.pctPerCount` contracts for city-state effects and implements the levy branch of `transferUnit`.

The WP-159 serial prerequisite registers the constants needed by lesson and Civilopedia placeholders at their current effective values. Record-backed values stay in their owning records, and the ruleset fingerprint continues to cover the authored files.

The WP-121 serial prerequisite exposes read-only Reports projections in the rules facade: `cityReport`, `resourceReport`, `goldReport`, `wonderReport`, `reportDeals` and `reportUpgrades`. City economy, sources/allocations, treasury, agreements and upgrades are scoped to the supplied viewer; wonders expose only the public completion, met builder identity and the count of met rivals with a site. Forecasts reuse the rules' rates and costs and do not advance the turn.

| Files | Why |
|---|---|
| `package.json`, `package-lock.json`, `.nvmrc`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`, `.prettierrc.json`, `.gitattributes`, `.editorconfig` | toolchain |
| `tools/gen.ts`, `tools/guard.ts`, `tools/check-imports.ts`, `tools/import-dag.json` | enforcement |
| `docs/architecture.md`, `AGENTS.md`, `REVIEW.md`, `.github/**`, `docs/workpackages/index.json` | process (`AGENTS.md`, `.github/**` and `docs/workpackages/index.json` are human-owned through CODEOWNERS) |
| `src/core/**` (after the core work package) | used by everything |
| `src/data/types.ts`, `src/data/build.ts`, `src/data/convert.ts`, `data/schema/**` (existing files), `data/rules/manifest.json` | ruleset contract |
| `src/rules/state/**`, `src/rules/engine/**`, `src/rules/api.ts`, `src/rules/effects/{types,collect,apply}.ts`, `src/rules/turn/order.ts` | engine contract and the round order; the public facade exposes district availability, activity, base type and repair items/cost for WP-077 and WP-077a ([ADR-0012](adr/0012-expose-read-only-district-selectors.md)) |
| every `src/rules/<system>/slice.ts`, `commands.ts`, `events.ts` | `GameState`, commands and events (sections 3.6, 3.9, 3.10) |
| `src/host/types.ts`, `src/host/workerProtocol.ts` | host interfaces used by client and tests |
| `src/client/state/signals.ts`, `src/client/debug/gameApi.ts` (the `window.__game` interface) | shared by lanes E, F, H and the end-to-end tests |
| `tests/support/makeState.ts`, `tests/support/testRuleset.ts` | shared test kit |

### 3.4 Generated registries

WP-071a registers religion labels, grouped city-state data, and the Era and Trade constant files. `buildRuleset` preserves the `cityStates`, `cityStateKinds`, and `quests` maps while keeping named records accessible through `records` and `order` ([ADR 0013](adr/0013-register-world-system-data-contract.md)).

The WP-150 serial contract registers `civs.json`. `buildRuleset` exposes its named `civs` and `leaders` groups through the group maps, `records`, and `order`, and its indexed colours through `palette`. Frozen manifests without this file still load.

WP-114a registers `constants/gp.json` as the `GP` namespace. The prophet cost constants are expressed in whole points (GP-240); the cutoff is a world-era index.

WP-170 registers `constants/world.json` as `WORLD` and exposes read-only camp and unit production quotes through the rules facade. The loader checks `WORLD` and `AIREWARDS` value bounds before fixed-point conversion. Camp and village yields are loaded in tenths; the Trader's base cost comes from its unit record ([ADR 0015](adr/0015-centralize-gameplay-defaults.md)).

WP-124c adds `LUMP_TURNS` (whole turns), `AMENITY_VALUE` (whole value points), and `GPP_VALUE` (tenths of a value point) to the existing `AI` constants namespace for AI-710.

WP-124e adds `BELIEF_HORIZON` (whole turns) and `BELIEF_FOCUS_MULT` (whole percent) to the same namespace for AI-720.

WP-124o registers the AI treaty proposal thresholds `DOF_PROPOSE`, `PACT_PROPOSE` and `ALLIANCE_PROPOSE` as whole attitude points in the existing `DIP` namespace for AI-820 and AI-840. They are distinct from the acceptance and keep thresholds.

WP-124g registers the remaining world-system AI tuning in `AIWORLD`. Project fallback utility and the faith bank threshold are stored in tenths; the envoy score table is represented by six named integer entries.

The science launch-project rows derive their fixed-point `baseCost` from `VIC.SPACE_COMPONENT_COST`. Their registration under WP-155 does not enable victory project runtime.

`content:check:m2` runs in `check:fast` locally and on CI. It requires M2-owned records and M2 references owned in M2 or earlier; missing later-owned records must name their owner in the deferral manifest. The full `content:check` still requires the full registry.

WP-172 runs shipped schema/reference validation and the TEST-140 ruleset snapshot check in `check:fast`. The frozen mechanics ruleset and calibration saves stay on their independent TEST-100 pin ([ADR 0016](adr/0016-separate-balance-snapshot-from-fixtures.md)).

Building area effects use the shared effect schema, so yield amounts and references in `aoe.effects` receive the same validation and fixed-point conversion as local building effects.

Effect and condition parameters may refer to manifest constants as `NAMESPACE.NAME`. Resolve the raw value before schema validation and apply the parameter's unit conversion once. The grouped city-state roster uses this contract for suzerain bonuses in `constants/cs.json`.

The natural wonder registry validates terrain relief, passability, tile counts, site IDs, and shared effects. Its tile and adjacent yield vectors are authored as whole units and load in tenths. The map and world consumers belong to WP-101.

The diplomacy registry preserves `attitudeModifiers`, `promises` and `casusBelli` as named maps and indexes their records by ID. Attitude values and decay load in tenths; the sole named hold duration is resolved from `DIP.DENOUNCE_TURNS`. Casus belli rows retain their validated grievance constant names.

The M2 ruleset manifest registers `constants/tile.json` after the existing categories. WP-053a owns both the registration and the registered file so the loader can validate the ruleset before WP-053. See [ADR 0009](adr/0009-empire-ruleset-manifest.md).

WP-070c appends `constants/ai.json` for Builder jobs, scouting, gold reserves and route scoring. Scout and job scores and gold reserves are whole numbers, except `BUILDER_DISTANCE_COST`, which is stored in score tenths. Route weights are integer percentages so faith's 0.75 multiplier stays exact. Builder automation radius remains in the `TILE` namespace (TILE-680).

WP-070c also registers the balanced AI yield weights as integer percentages, the housing values, promotion thresholds, and the remaining automation selection thresholds in `AI`. For the district-management UI, `ARCH.MAX_QUEUE_ITEMS`, `CITY.WORK_RADIUS`, `CITY.CLAIM_RADIUS`, and `DIST.DIST_PLACE_RADIUS` use the same ruleset entries as the underlying rules.

AI purchase and quest thresholds use whole turns (`TILE_BUY_UPKEEP_TURNS`, `PURCHASE_MIN_TURNS`, `QUEST_MAX_TURNS`). `MIL_DOMINATION_MULT` uses a whole percent (150 for 1.5×), like `MIL_RESERVE_PER_CITY_PCT`.

WP-122a registers `ai-profiles.json` as non-display data. The loader validates and freezes it as `Ruleset.aiProfiles`, outside `records` and `order`. Its leader map is keyed by canonical `ldr.*` ID and contains `civ`, `aiPersonality` and `focusPref`. Its difficulty map is keyed by `diff.*` ID and contains `warGraceTurn`, `aiWarMotivation` and `ratioHumanDivisorPct`. The setup contract does not change.

WP-124m adds the required integer fields `victoryDenialMax` and `aiEnvoyKeep` to each AI profile difficulty row, using VIC-200's table 3.4 without defaults.

The WP-157 serial prerequisite moves all difficulty fields to `difficulties.json` and exposes the schema-validated rows as `Ruleset.difficulties`. `buildRuleset` generates each row's Table 3.5 effects; victory registers their provider for major cities and civilizations. Economic collectors evaluate `owner.controller` against the target owner; combat also evaluates `combat.opponentOwner` against the actual opposing owner. The engine helper `difficultyRow(state, ctx)` reads the game's setup row and is re-exported by victory and the rules API. `Ruleset.aiProfiles` retains leader profiles only.

Focus and posture constants in `AIPLANNING` retain their authored integer turns, scores, distances and percentages. They do not change the existing `AI` namespace. `RAZE_LOYALTY_CHANGE` is whole loyalty per turn; consumers convert it to tenths to compare with the capture preview.

WP-053b registers the schema-backed `projects.json` and `improvements.json` files before tile constants. It ships both registered files and the matching fixtures; WP-053 supplies the roster. See [ADR 0010](adr/0010-register-projects-and-improvements.md).

WP-053c registers `resources.json` after `improvements.json`, with the resource roster from tile table 3.4 and refreshed fixtures. Improvement references resolve against WP-053's shipped roster.

WP-053d registers `features.json` after `terrains.json` and ships all six records from tile table 3.2. Terrain references resolve at load time. Removal ability IDs are checked by prefix, as in the technology unlock lists, until the ability roster ships.

WP-053e registers `great-people.json` with the seven `gp.*` class IDs in GP-010 order so district class references resolve at load time. Individual people (`person.*`) and class gameplay remain with the Great People packages.

WP-053f registers `promotions.json`. Promotion rows reference a unit class and any alternative prerequisite promotions and use the shared effect schema. Promotion data that requires new effect kinds lands after those kinds are registered.

WP-053g registers `village-rewards.json` in WORLD table 3.2 order. Unit grants and technology eligibility conditions use checked references; village choices consume the registered reward order.

WP-053h registers `policies.json` as a mixed ordered array of `ptree.*` and `pol.*` rows (POL table 3.8). Tree slots, policy prerequisites and grant references are checked. Static effects use the generated effect schema; policy and finisher grants use the civ-scoped `grant` envelope with one of the policy grant parameters in POL table 3.6. See [ADR 0011](adr/0011-register-policy-trees-and-policies.md).

WP-043 registers `resource.copy {resource, count}` for WP-057. Counts are signed whole copies; deal delivery and Zanzibar supply remain with their M3 providers.

**Table 3.4: outputs of `npm run gen`**

| Output | Inputs | Contents |
|---|---|---|
| `src/rules/_generated/registry.ts` | `src/rules/*/system.ts`, `slice.ts`, `commands.ts`, `events.ts` | `SYSTEMS` sorted by `order`; `Command` and `GameEvent` unions; `CommandType`, `EventType`; handler map; reaction lists per event type; round-step implementations keyed by step; blockers, invariants and effect providers in system order; slice keys and initial-slice factories; the composed `GameState` type |
| `src/rules/effects/_generated/kinds.ts` | `src/rules/effects/kinds/*.ts`, `conditions/*.ts` | `EffectKindId` and `ConditionKindId` unions, parameter types, appliers, evaluators |
| `src/data/_generated/effect-schema.ts` | `data/schema/effects/*.schema.json`, `data/schema/conditions/*.schema.json` | Shared effect envelope and `oneOf` over effect and condition kinds |
| `src/rules/state/_generated/migrations.ts` | `src/rules/state/migrations/*.ts` | ordered migration list; generation fails unless versions are consecutive from 1 |
| `src/data/_generated/constants.ts` | `data/rules/constants/*.json` | `Constants` interface namespaced by document prefix, with each constant's kind |
| `src/data/_generated/i18nKeys.ts` | `data/i18n/en/*.json` | `I18nKey` union and the merged English string table |
| `src/core/_generated/tables.ts` | `tools/tables/*.ts` | integer tables (ARCH-590) as frozen number arrays |
| `src/client/ui/_generated/screens.ts` | `src/client/ui/screens/*/screen.ts` | screen registry |
| `src/client/input/_generated/actions.ts` | `src/client/input/actions/*.ts` | action registry with default keys |
| `src/client/anim/_generated/steps.ts` | `src/client/anim/steps/*.ts` | event type to animation-step builder map |

### 3.5 Core types

```ts
// ===== src/core/types.ts =====
export type T10 = number;        // integer tenths: 1 game unit = 10 (ARCH-210)
export type Q4 = number;         // integer quarter movement points: 1 MP = 4
export type Pct = number;        // integer percent: 25 = 25 %
export type Turn = number;       // game turn, starting at 1
export type TileIndex = number;  // row * width + col, odd-r storage (ARCH-260)
export type Dir = 0 | 1 | 2 | 3 | 4 | 5;   // 0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE
export interface Axial { q: number; r: number }
export interface Offset { col: number; row: number }
export type RngState = [number, number, number, number];   // sfc32: four uint32 words
export type DeepReadonly<T> = T extends (infer E)[] ? readonly DeepReadonly<E>[]
  : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;

// ===== src/rules/state/ids.ts =====
export type CivId = number;      // index into GameState.civs (ARCH-230)
export type EntityId = number;   // from meta.nextId, >= 1, never reused
export type CityId = EntityId;
export type UnitId = EntityId;
export type RouteId = EntityId;
export type ProposalId = EntityId;
export type DealId = EntityId;
export type GreatWorkId = EntityId;
export type PairKey = `${number}:${number}`;   // `${a}:${b}` with a < b
export type DirKey = `${number}>${number}`;    // `${from}>${to}`

// Content IDs: one template-literal type per REG-040 prefix (ARCH-240):
export type ContentId = `${string}.${string}`;  // any category; used only where several categories are allowed
export type TerrainId = `ter.${string}`;        export type FeatureId = `feat.${string}`;
export type ResourceId = `res.${string}`;       export type ImprovementId = `imp.${string}`;
export type UnitTypeId = `unit.${string}`;      export type UnitClassId = `uclass.${string}`;
export type BuildingId = `bld.${string}`;       export type DistrictTypeId = `dist.${string}`;
export type WonderId = `won.${string}`;         export type ProjectId = `proj.${string}`;
export type TechId = `tech.${string}`;          export type EraId = `era.${string}`;
export type PolicyTreeId = `ptree.${string}`;   export type PolicyId = `pol.${string}`;
export type GreatPersonClassId = `gp.${string}`;  export type GreatPersonId = `person.${string}`;
export type CivTypeId = `civ.${string}`;        export type LeaderId = `ldr.${string}`;
export type CityStateTypeId = `cs.${string}`;   export type NaturalWonderId = `nw.${string}`;
export type AbilityId = `abl.${string}`;        // tech-unlocked abilities and permissions (REG table 3.17)
export type BeliefId = `bel.${string}`;         // pantheons too
export type DedicationId = `ded.${string}`;     export type FactionId = `faction.${string}`;
export type DifficultyId = `diff.${string}`;    export type MapSizeId = `mapsize.${string}`;
export type MapTypeId = `maptype.${string}`;    export type PromotionId = `promo.${string}`;
export type ReligionId = `religion.${string}`;  export type MomentId = `moment.${string}`;
export type VillageRewardId = `reward.${string}`;   export type QuestKindId = `quest.${string}`;
export type AttitudeModifierId = `attitude.${string}`;  export type PromiseKindId = `promise.${string}`;
export type CasusBelliId = `casus.${string}`;
export type I18nKey = string;            // narrowed to the generated union (ARCH-780)

// ===== src/rules/engine/breakdown.ts =====
export type NumUnit = 'T10' | 'Q4' | 'int' | 'pct';
export interface Breakdown {
  unit: NumUnit;
  total: number;                         // always === the sum of parts[i].value
  parts: BreakdownPart[];
}
export interface BreakdownPart {
  op: 'base' | 'add' | 'pct' | 'clamp';
  label: I18nKey;
  params: Record<string, string | number>;
  value: number;                         // contribution in `unit`; for 'pct' the floored amount it adds
  pct: Pct | null;                       // the summed percentage of a 'pct' part, else null
  source: EffectSource | null;
}

// ===== src/rules/engine/types.ts =====
export type Validation =
  | { ok: true }
  | { ok: false; reason: I18nKey; params: Record<string, string | number | null> };
export type ApplyResult =
  | { ok: true; events: GameEvent[] }
  | { ok: false; reason: I18nKey; params: Record<string, string | number | null> };
export interface EmitScope { tiles: TileIndex[]; civs: CivId[]; global: boolean }
export interface CommandBase { type: string; civ: CivId }
export interface EventBase { type: string; seq: number; turn: Turn; seenBy: CivId[] }
export interface InvariantError { system: string; code: string; message: string }
export interface RoundScratch {
  yields: Record<CityId, CityYieldSnapshot>;     // step 2
  civYields: Record<CivId, CivYieldSnapshot>;    // step 2, adjusted by step 4 (deficit)
}
export interface MapGenResult {                  // MAP-130; never stored in GameState
  map: MapState;
  cityStateSites: TileIndex[];
  naturalWonders: Record<NaturalWonderId, TileIndex[]>;
  villages: TileIndex[];
  log: MapGenLog;
}
export interface MapGenLog {                     // MAP-130; holds no time
  landAttempts: number; landMaps: number; placementAttempts: number; fallback: boolean;
  failedChecks: string[]; relaxedStartDistance: number | null; nwSpacingRelaxed: number;
  mainlandB?: number;                           // 0 when there is no mainland B
  shortfalls: Record<ContentId, number>;
}
export interface CityYieldSnapshot {
  food: Breakdown; production: Breakdown; gold: Breakdown; science: Breakdown; culture: Breakdown;
  faith: Breakdown; borderCulture: Breakdown; gpp: Record<GreatPersonClassId, Breakdown>;
}
export interface CivYieldSnapshot {
  gold: Breakdown; science: Breakdown; culture: Breakdown; faith: Breakdown;   // empire totals incl. civ-level sources
  gpp: Record<GreatPersonClassId, Breakdown>;
}
```

### 3.6 GameState

Each slice is defined in the file named in its comment; the field comments name the owning system where it differs from the slice's system. All `T10` fields are tenths; all arrays marked "sorted" are kept sorted ascending.

The shared fields are exported as `CoreState<TEvent>` from `src/rules/state/types.ts`; the generated registry binds its event parameter to the complete event union. The state module exposes `checkCoreInvariants` so the engine can supply slice keys, allocated IDs and unit classification before running registered system invariants.

Each listed slice module declares `SLICE_KEYS` for registry composition. The diplomacy slice declares the shared `ProposalTerms` and `DealItem` types, which the diplomacy command module re-exports.

```ts
// ===== src/rules/state/types.ts (core) + composed by src/rules/_generated/registry.ts =====
export interface GameState {
  meta: MetaState;                              // turn, engine
  map: MapState;                                // map (terrain), tiles (improvements, roads), cities (owner, city)
  civs: Civ[];                                  // index === CivId
  cities: Record<CityId, City>;                 // cities
  units: Record<UnitId, Unit>;                  // units, movement, combat
  stats: Record<CivId, Record<string, number>>; // counters, key `<system>.<name>` (ARCH-330)
  log: EventLog;                                // engine
  districts: DistrictsSlice;                    // rules/districts/slice.ts
  wonders: WondersSlice;                        // rules/wonders/slice.ts
  tech: TechSlice;                              // rules/tech/slice.ts
  eras: ErasSlice;                              // rules/eras/slice.ts
  culture: CultureSlice;                        // rules/culture/slice.ts
  religion: ReligionSlice;                      // rules/religion/slice.ts
  greatPeople: GreatPeopleSlice;                // rules/greatpeople/slice.ts
  trade: TradeSlice;                            // rules/trade/slice.ts
  loyalty: LoyaltySlice;                        // rules/loyalty/slice.ts
  cityStates: CityStatesSlice;                  // rules/citystates/slice.ts
  diplomacy: DiplomacySlice;                    // rules/diplomacy/slice.ts
  world: WorldSlice;                            // rules/world/slice.ts
  victory: VictorySlice;                        // rules/victory/slice.ts
  history: HistorySlice;                        // rules/victory/slice.ts
  ai: AISlice;                                  // rules/memory/slice.ts
}

// ---------- meta ----------
export interface MetaState {
  strategicSlotsPerSource?: number; // UNIT-930; set during map creation
  schemaVersion: number;                        // CURRENT_SCHEMA_VERSION at creation or after migration
  rulesetVersion: string;                       // data/rules/manifest.json version when created or last loaded
  rulesetHash: string;
  setup: GameSetup;
  turn: Turn;
  phase: 'player' | 'ai' | 'ended';              // never 'player' in a spectator game (ARCH-500)
  activeCiv: CivId;
  nextId: EntityId;
  rng: Record<RngStreamId, RngState>;           // stored streams (Table 3.12)
}
export type RngStreamId = 'combat' | 'barbarians' | 'cityStates' | 'greatPeople' | 'general';
export interface GameSetup {                    // fields and checks: victory-flow.md tables 3.1 and 3.2
  seed: string;
  mapSize: MapSizeId;
  mapType: MapTypeId;                           // 'random' is accepted as createGame input only (VIC-030)
  difficulty: DifficultyId;
  players: SetupPlayer[];                       // majors in CivId order; players[0] is the human seat;
                                                // human: false on every seat makes a spectator game (VIC-105)
  cityStateCount: number;
  barbarians: 'off' | 'normal' | 'raging';
  villages: boolean;
  victories: { domination: boolean; science: boolean; culture: boolean };
  religionLimit: 'standard' | 'onePerCiv';
  startQuality: 'balanced' | 'standard' | 'legendary';
  flags: Record<string, boolean>;               // keys of victory-flow.md table 3.2 check 12: continentsTwoPlusTwo
                                                // (ruling B8, MAP-120), aiFocusPreferred (TEST-415), noVictory
                                                // (ruling E18, TEST-810; tools and tests only)
}
export interface SetupPlayer { civType: CivTypeId; human: boolean }
// createGame input type: GameSetupInput = GameSetup with mapType: MapTypeId | 'random' and
// players[].civType: CivTypeId | 'random'; meta.setup always holds the resolved GameSetup (VIC-030).
// GameSetup has no gameId (VIC-050).

// ---------- map (map, tiles) ----------
export interface MapState {
  width: number;
  height: number;
  tiles: Tile[];                                // length width * height; index = TileIndex
  rivers: RiverPath[];                          // ordered edges for rendering; adjacency uses Tile.rivers
  starts: TileIndex[];                          // generated start tile per major CivId
}
export interface Tile {
  terrain: TerrainId;                           // includes water terrains (coast, ocean, lake)
  relief: 'flat' | 'hills' | 'mountain';
  feature: FeatureId | null;                    // tiles alone after map generation (chopping; site creation and
                                                // founding through clearTileForSite, TILE-780)
  resource: ResourceId | null;                  // tiles alone after map generation (harvesting, clearTileForSite)
  rivers: number;                               // 6-bit mask, bit d = river on the edge toward Dir d; mirrored on the neighbour
  naturalWonder: NaturalWonderId | null;
  improvement: ImprovementId | null;            // tiles alone (raze through removeImprovement, TILE-570; city-state
                                                // placement through placeImprovement, TILE-565)
  pillaged: boolean;                            // tiles alone: the improvement is pillaged (TILE-900; every repair
                                                // through repairImprovementAt, TILE-945)
  road: boolean;                                // tiles only, through addRoad (TILE-820; trade, districts, cities
                                                // and abilities call it)
  owner: CivId | null;                          // cities (territory)
  city: CityId | null;                          // cities: the owning city
  landmass: number;                             // 0 for water, else connected land region id >= 1
  waterBody: number;                            // 0 for land, else connected water region id >= 1
}
export interface RiverPath { id: number; edges: [TileIndex, Dir][] }    // source to mouth

// ---------- civilisations ----------
export interface Civ {
  id: CivId;
  kind: 'major' | 'cityState' | 'freeCities' | 'barbarian';
  civType: CivTypeId | null;                    // majors
  leader: LeaderId | null;                      // majors
  cityStateType: CityStateTypeId | null;        // city-states
  isHuman: boolean;
  alive: boolean;                               // victory (elimination)
  eliminatedTurn: Turn | null;
  capital: CityId | null;                       // cities
  originalCapital: CityId | null;               // cities: first city a major founds; never changes
  colour: number;                               // index into the ruleset palette (CIV)
  difficulty: DifficultyId;                     // level whose AI or human row applies (VIC)
  gold: T10;                                    // engine helper addGold only, called by any system (ARCH-450)
  faith: T10;                                   // engine helper addFaith only, called by any system (ARCH-450)
  deficitTurns: number;                         // cities: consecutive turns ending with a gold shortfall
  warWeariness: number;                         // cities: integer war-weariness points
  settlersTrained: number;                      // cities: settler cost escalation (ruling A4)
  buildersTrained: number;                      // cities: builder cost escalation
  cityNameIndex: number;                        // cities: next unused entry of the civ's name list
  explored: string;                             // visibility: base64 bitset, bit i = tile i ever seen ('' for non-majors)
  seen: Record<TileIndex, SeenTile>;            // visibility: snapshot of explored tiles not visible now (majors)
}
export interface SeenTile {                    // written by visibility when the tile leaves the visible set (MAP-950),
                                               // by revealTiles (MAP-980) and by refreshSeenTile (MAP-985); contents
                                               // MAP-950, ART-290
  turn: Turn;
  feature: FeatureId | null;
  resource: ResourceId | null;                  // as the civ could see it (TILE-410 resource visibility)
  improvement: ImprovementId | null;
  pillaged: boolean;
  road: boolean;
  owner: CivId | null;
  city: CityId | null;                          // may name a razed city (ARCH-310 exemption, MAP-955)
  cityNameKey: I18nKey | null;                  // the City Center's nameKey, customName and population when the
  cityCustomName: string | null;                // snapshot was taken; all null on a tile without a City Center
  cityPopulation: number | null;
  cityCapital: boolean;                         // the city was its owner's capital (ART-290)
  cityWalls: boolean;                           // ART-240's wall condition held
  cityIndustrial: boolean;                      // ART-240's owner era was Industrial or Modern
  district: DistrictTypeId | null;
  districtComplete: boolean;
  wonder: WonderId | null;
  wonderComplete: boolean;                      // each boolean is false where it does not apply
  camp: boolean;
  village: boolean;
}

// ---------- cities (cities; hp, wallHp, strikeTurn and lastDamagedTurn: combat) ----------
export interface City {
  id: CityId;
  owner: CivId;
  founder: CivId;
  nameKey: I18nKey | null;                      // name from the civ's list; null when customName is set
  customName: string | null;                    // player rename (free text)
  tile: TileIndex;
  foundedTurn: Turn;
  acquired: CityAcquisition;
  population: number;
  food: T10;                                    // stored food toward the next citizen
  border: { store: T10; claimed: number };      // culture border store; t = tiles claimed by culture (ruling A9)
  worked: TileIndex[];                          // sorted; excludes the centre
  locked: TileIndex[];                          // sorted; subset of worked
  specialists: Record<TileIndex, number>;       // district tile -> specialists working there
  specialistLocks: TileIndex[];                 // sorted; district tiles whose specialist count is locked (CITY-320)
  focus: CityFocus;
  queue: QueueItem[];                           // [0] is in production; length <= MAX_QUEUE_ITEMS
  repeat: boolean;                              // re-append a completed unit item (B12)
  progress: Record<string, T10>;                // queueItemKey -> production stored (units, buildings, projects, repairs)
  overflow: T10;
  hp: number;                                   // combat
  wallHp: number;                               // combat; 0 = no standing walls
  lastDamagedTurn: Turn | null;                 // combat
  strikeTurn: Turn | null;                      // combat: last turn the city struck
  rebelTurn: Turn | null;                       // world: last Unrest rebel spawn
  captureChoice: CaptureChoice | null;          // pending keep/raze/liberate decision of the captor
}
export interface CityAcquisition {
  how: 'founded' | 'captured' | 'liberated' | 'revolted' | 'joined' | 'ceded' | 'returned';
  turn: Turn;
  from: CivId | null;
}
export type CityFocus = 'balanced' | 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';
export interface CaptureChoice { captor: CivId; from: CivId; options: ('keep' | 'raze' | 'liberate')[] }
export type QueueItem =
  | { kind: 'unit'; id: UnitTypeId }
  | { kind: 'building'; id: BuildingId }
  | { kind: 'district'; id: DistrictTypeId; tile: TileIndex }   // progress lives on the district site
  | { kind: 'wonder'; id: WonderId; tile: TileIndex }           // progress lives on the wonder site
  | { kind: 'project'; id: ProjectId }
  | { kind: 'repair'; tile: TileIndex; building: BuildingId | null };   // null = the district itself
// queueItemKey: 'unit:<id>', 'building:<id>', 'project:<id>', 'repair:<tile>:<building|district>'

// ---------- units (units; tile, moves, embarked, movementLocked: movement, which combat calls through its export
// moveUnitTo for UNIT-580's advance and UNIT-740/UNIT-750's capture move-in; tile and embarked of Traders also trade
// (TRADE-150, TRADE-440, TRADE-445, TRADE-450, TRADE-600); hp: combat (damage) and units (healing, healUnit); xp: units
// (gainXp); attackedTurn, attacksThisTurn and fortifyTurns on an attack: combat (UNIT-390); charges: tiles for build
// actions and TILE-615 grants, otherwise set only at creation or type change from initialCharges; the tiles build
// handlers may set the acting unit's moves to 0 and clear its goto order (TILE-640); the districts Pillage handler
// sets the pillaging unit's moves, pillagedTurn and fortifyTurns (UNIT-970)) ----------
export interface Unit {
  id: UnitId;
  owner: CivId;
  type: UnitTypeId;
  tile: TileIndex;
  hp: number;                                   // 1..100 while alive
  moves: Q4;
  maxMoves: Q4;                                 // units: UNIT-030; set at creation, reset, embark or disembark,
                                                // relocation that changes embarked, and upgrade
  xp: number;
  xpBonusPct: Pct;                              // units: fixed when trained or bought (UNIT-830), else 0
  movesBonus: number;                           // whole MP, default 0, kept on upgrade (CIV-530)
  promotions: PromotionId[];                    // in the order taken
  embarked: boolean;
  charges: number;                              // 0 for types without charges
  order: UnitOrder | null;
  homeCity: CityId | null;                      // trade: a trader's origin city; null for other units
  createdTurn: Turn;
  movedTurn: Turn | null;                       // last turn it moved
  attackedTurn: Turn | null;                    // last turn it attacked
  pillagedTurn: Turn | null;                    // last turn it pillaged
  attacksThisTurn: number;
  movementLocked: boolean;                      // entered enemy ZOC this turn; cleared by the units round step
  fortifyTurns: number;
}
export type UnitOrder =
  | { kind: 'skip'; turn: Turn }
  | { kind: 'sleep' }
  | { kind: 'fortify' }
  | { kind: 'alert' }
  | { kind: 'heal' }
  | { kind: 'explore' }
  | { kind: 'automate' }                        // builder automation or trader route automation
  | { kind: 'goto'; target: TileIndex; path: TileIndex[] };

// ---------- log ----------
export interface EventLog { nextSeq: number; entries: GameEvent[] }   // logged events of the last LOG_KEEP_TURNS turns

// ===== rules/districts/slice.ts =====
export interface DistrictsSlice {
  byTile: Record<TileIndex, District>;          // includes every City Center
  pins: Record<CivId, Record<TileIndex, DistrictTypeId | WonderId>>;   // planning pins (DIST-940); never affect rules
}
export interface District {
  tile: TileIndex;
  city: CityId;
  type: DistrictTypeId;                         // dist.city_center for city centres; may change on transfer (CIV-140)
  builtAs: DistrictTypeId;                      // the type it was placed as; never changes (CIV-140)
  complete: boolean;                            // false = placed site under construction
  progress: T10;
  cost: T10;                                    // locked when placed (ruling A2)
  pillaged: boolean;
  hp: number;                                   // combat: Encampment hit points; 0 for other types
  strikeTurn: Turn | null;                      // combat: last turn the Encampment struck (EncampmentStrike)
  buildings: DistrictBuilding[];                // in build order
}
export interface DistrictBuilding { id: BuildingId; builtAs: BuildingId; pillaged: boolean; turn: Turn }   // builtAs: CIV-140

// ===== rules/wonders/slice.ts =====
export interface WondersSlice {
  built: Record<WonderId, BuiltWonder>;
  sites: Record<TileIndex, WonderSite>;         // placed, unfinished wonders (one civ's city per tile)
}
export interface BuiltWonder { civ: CivId; city: CityId; tile: TileIndex; turn: Turn }
export interface WonderSite { city: CityId; wonder: WonderId; progress: T10; placed: Turn }

// ===== rules/tech/slice.ts =====
export interface TechSlice { civs: Record<CivId, CivTech> }   // majors only
export interface CivTech {
  known: TechId[];                              // sorted in ruleset order
  queue: TechId[];                              // [0] is being researched; [] = none chosen
  progress: Record<TechId, T10>;                // science stored per unresearched tech (kept when switching)
  boosted: Record<TechId, Pct>;                 // eurekas triggered: tech -> percentage locked at trigger (TECH-410)
  overflow: T10;                                // the bank (TECH-310)
  futureTechs: number;
  lifetime: T10;                                // all science earned
  lastScience: T10;                             // science per turn of the last research step; 0 at start (TECH-300)
}

// ===== rules/eras/slice.ts =====
export interface ErasSlice {                   // eras-ages.md table 3.6
  world: EraId;
  worldSince: Turn;
  countdown: { era: EraId; startsTurn: Turn } | null;
  civs: Record<CivId, CivEra>;                  // majors only
  firsts: Record<MomentKey, [CivId, Turn][]>;   // `first N` earnings per moment key
}
export type MomentKey = string;                 // a MomentId, or `${MomentId}/${subject key}` (eras-ages.md 3.6)
export interface CivEra {
  score: number;                                // era score in the current era, carry included
  carry: number;                                // the carried part
  age: 'normal' | 'golden' | 'dark' | 'heroic';
  dedications: DedicationId[];                  // active dedications; sorted
  dedicationChoice: number;                     // dedications still to choose; 0 = none pending
  once: MomentKey[];                            // earned `once` keys; sorted
  eraOnce: string[];                            // `once per era` keys and ERA-290 tally keys of the current world era;
                                                // sorted; emptied by ERA-130
  turnCounts: { turn: Turn; counts: Record<string, number> };   // per-turn counts (ERA-230, ERA-290)
  tally: EraTally;                              // dedication-trigger counts of the current world era (ERA-290)
  lastTally: EraTally;                          // the same for the previous world era
  darkBelow: number | null;                     // current thresholds; null in Modern
  goldenAt: number | null;
  ages: AgeRecord[];                            // one record per age, oldest first (ERA-130)
}
export interface EraTally { districts: number; eurekas: number; routes: number; kills: number; captures: number }
export interface AgeRecord {
  era: EraId;                                   // the world era the age applies to
  age: 'normal' | 'golden' | 'dark' | 'heroic';
  turn: Turn;
  score: number | null;                         // the previous era's final score and thresholds; null in the first record
  darkBelow: number | null;
  goldenAt: number | null;
}

// ===== rules/culture/slice.ts =====
export interface CultureSlice {
  civs: Record<CivId, CivCulture>;              // majors only
  greatWorks: Record<GreatWorkId, GreatWork>;
}
export interface CivCulture {
  culture: T10;                                 // banked culture for policies
  lifetime: T10;
  policies: PolicyId[];                         // in adoption order
  freePolicies: number;                         // unspent free policies
  treesCompleted: PolicyTreeId[];               // in completion order
}
export interface GreatWork {
  id: GreatWorkId;
  person: GreatPersonId;                        // the Great Artist who made it
  owner: CivId;
  city: CityId;
  tile: TileIndex;                              // district holding the slot
  building: BuildingId;                         // building providing the slot
  created: Turn;
}

// ===== rules/religion/slice.ts =====
export interface ReligionSlice {
  pantheons: Record<CivId, BeliefId>;
  religions: Record<ReligionId, Religion>;      // founded religions only
  cities: Record<CityId, CityReligion>;         // every city, city-states included
  missionaries: Record<UnitId, { religion: ReligionId; strength: Pct }>;
  foundable: CivId[];                           // civs holding a prophet claim and no religion yet (REL-260); sorted
}
export interface Religion {
  id: ReligionId;
  customName: string | null;
  founder: CivId;
  holyCity: CityId;
  beliefs: BeliefId[];                          // founder, follower; then worship, enhancer once enhanced
  enhanced: boolean;
  founded: Turn;
}
export interface CityReligion {
  pressure: Record<string, number>;             // ReligionId or 'none' -> accumulated integer pressure
  followers: Record<string, number>;            // ReligionId or 'none' -> citizens; sums to population
  majority: ReligionId | null;
  inquisitionReadyTurn: Turn | null;
  immuneUntil: Turn | null;
}

// ===== rules/greatpeople/slice.ts =====
export interface GreatPeopleSlice {
  points: Record<CivId, Record<GreatPersonClassId, T10>>;   // majors
  offers: Record<GreatPersonClassId, GreatPersonId[]>;      // current candidates per class, roster order
  claimed: Record<GreatPersonId, { civ: CivId; turn: Turn; city: CityId | null }>;   // GP-030; city may be razed
  passed: Record<CivId, GreatPersonId[]>;                   // offers this civ passed on; cleared when offers change
  autoEligible: Record<CivId, GreatPersonId[]>;             // set on CivTurnEnded (GP-315), class then roster order
  recruited: Record<CivId, number>;
  units: Record<UnitId, { person: GreatPersonId }>;         // living great-person units
  prophetsClaimed: number;
}

// ===== rules/trade/slice.ts =====
export interface TradeSlice {
  routes: Record<RouteId, TradeRoute>;
  posts: Record<CityId, CivId[]>;               // trading posts in a city; sorted
}
export interface TradeRoute {
  id: RouteId;
  owner: CivId;
  trader: UnitId;
  origin: CityId;
  destination: CityId;
  path: TileIndex[];                            // origin centre to destination centre inclusive
  started: Turn;
  lockedUntil: Turn;
  pathPos: number;                              // trader's index on path (shuttle)
  dir: 1 | -1;
}

// ===== rules/loyalty/slice.ts =====
export interface LoyaltySlice {
  cities: Record<CityId, { value: T10; lastDelta: T10 }>;  // value 0..1000 (= 0..100 loyalty)
  joinOffers: Record<CityId, CivId>;            // Free City offering to join a human civ
  barred: Record<CityId, CivId[]>;              // civs that rejected a join, sorted
  revolted: Record<CityId, { turn: Turn; from: CivId }>;   // last revolt and the major it left (LOY-040, LOY-510;
                                                // invariant: `from` is a major, LOY-920)
}

// ===== rules/citystates/slice.ts =====
export interface CityStatesSlice {
  states: Record<CivId, CityStateRecord>;       // key = city-state CivId
  influence: Record<CivId, { points: T10; unspent: number }>;   // per major
}
export interface CityStateRecord {               // CS-960
  type: CityStateTypeId;
  city: CityId | null;                          // null while conquered
  envoys: Record<CivId, number>;                // major -> envoys placed
  suzerain: CivId | null;
  quests: Record<CivId, Quest | null>;          // per major
  firstMet: CivId | null;
  questEmptied: Record<CivId, Turn>;            // turn a major's quest slot emptied
  directWars: CivId[];                          // majors at war with this city-state directly (CS-800); sorted
  envoysAtConquest: Record<CivId, number>;      // envoys held when the city was conquered (CS-900, CS-920)
  levy: { by: CivId; until: Turn; units: UnitId[] } | null;   // active levy (CS-720)
  levyReadyTurn: Turn;                          // earliest turn of the next levy; initially 0
}
export interface Quest { kind: QuestKindId; target: string | null; issued: Turn }

// ===== rules/diplomacy/slice.ts =====
export interface DiplomacySlice {
  pairs: Record<PairKey, Pair>;                 // one per pair of majors and per major–city-state pair, created at setup
                                                // (DIP-020: no pair between two city-states); barbarians and Free
                                                // Cities have no pairs and are at war with everyone
  views: Record<DirKey, View>;                  // every ordered pair of majors: how `from` regards `to`
  proposals: Record<ProposalId, Proposal>;
  deals: Record<DealId, Deal>;
}
export interface Pair {
  met: Turn | null;
  status: 'peace' | 'war';
  war: War | null;
  peaceTreatyUntil: Turn | null;
  lastPeaceTurn: Turn | null;
  friendship: Treaty | null;
  defensivePact: Treaty | null;
  alliance: Alliance | null;
  treatyEndedTurn: Turn | null;                 // turn the last treaty of the pair ended (DIP-580)
  treatyEndedBy: CivId | null;                  // the civ whose notice ended it
}
export interface War {
  since: Turn;
  aggressor: CivId;
  casusBelli: CasusBelliId;                     // surprise, formal or justified (DIP)
  points: Record<CivId, number>;                // war-score points per side
  cities: Record<CivId, number>;                // net cities each side has captured in this war (DIP-370, DIP-390)
  lastCityChangeTurn: Turn;
  lastCombatTurn: Turn | null;
  lastKillTurn: Turn | null;                    // DIP-340
  jointPartners: Record<CivId, CivId | null>;   // partner each side declared jointly with
  separatePeaceAfter: Turn | null;              // joint war: no separate peace before this turn
}
export interface Treaty { since: Turn; until: Turn | null; noticeBy: CivId | null }
export interface Alliance {
  since: Turn; points: T10; level: 1 | 2 | 3; endsTurn: Turn | null; lastEurekaTurn: Turn | null;
  noticeBy: CivId | null;
}
export interface View {
  modifiers: AttitudeModifier[];                // event-driven modifiers; live ones are computed by selectors
  grievances: T10;                              // G(from -> to)
  grievanceParts: Record<'war' | 'capture' | 'shared' | 'other' | 'decay', T10>;   // DIP-245
  captured: Record<CityId, T10>;                // grievance g of each city `to` captured from `from` (DIP-190);
                                                // keys may name razed cities (ARCH-310)
  denounced: Turn | null;                       // turn `from` denounced `to` (active)
  openBorders: boolean;                         // `from` grants `to` passage
  promises: PromiseRecord[];                    // promises `to` made to `from`
  untrustworthyUntil: Turn | null;
  cooldowns: Record<string, Turn>;              // keys exactly DIP-025's -> earliest turn `from` may propose again
  troopsOnBorder: number;                       // consecutive turns
  massingWarned: Turn | null;                   // DIP-920
  attitudeHistory: number[];                    // last 10 turns, oldest first
}
export interface AttitudeModifier {
  key: AttitudeModifierId;
  value: T10;
  decayPerTurn: T10;
  expires: Turn | null;
  since: Turn;
}
export interface PromiseRecord { kind: PromiseKindId; made: Turn; until: Turn; state: 'active' | 'kept' | 'broken' }
export interface Proposal { id: ProposalId; from: CivId; to: CivId; terms: ProposalTerms; turn: Turn }
export interface Deal {
  id: DealId;
  a: CivId;
  b: CivId;
  items: { from: CivId; item: DealItem }[];
  start: Turn;
  end: Turn;
  missingTurns: Record<CivId, number>;          // consecutive turns a giver lacked a traded resource
  origin: 'trade' | 'gift' | 'peace' | 'demand';   // DIP-630, DIP-430, DIP-850
}

// ===== rules/world/slice.ts =====
export interface WorldSlice {
  camps: Record<TileIndex, Camp>;
  campBlocks: Record<TileIndex, Turn>;          // cleared camp tile -> turn until which no camp spawns nearby
  nextCampTurn: Turn;
  spawnCount: number;                           // barbarian spawns so far (every third is ranged)
  villages: TileIndex[];                        // unexplored tribal villages; sorted
  villageOffers: Record<CivId, VillageOffer | null>;
  lastVillageReward: Record<CivId, VillageRewardId | null>;
  naturalWonders: Record<NaturalWonderId, { tiles: TileIndex[]; discoveredBy: CivId[]; firstTurn: Turn | null }>;
  alpineUnits: UnitId[];                        // units holding Matterhorn's Alpine Training (WORLD-650); sorted
  homes: Record<UnitId, BarbarianHome>;         // barbarian leash (WORLD-010, WORLD-290)
}
export type BarbarianHome = { kind: 'camp'; tile: TileIndex } | { kind: 'city'; city: CityId };
export interface Camp { tile: TileIndex; created: Turn; nextSpawnTurn: Turn; spawns: number; guard: UnitId | null }
export interface VillageOffer { tile: TileIndex; unit: UnitId; options: VillageRewardId[] }

// ===== rules/victory/slice.ts =====
export interface VictorySlice {
  winner: CivId | null;
  type: 'domination' | 'science' | 'culture' | null;    // no conquest victory (decision 3, VIC-455)
  turn: Turn | null;
  continued: boolean;
  resume: { phase: 'player' | 'ai'; activeCiv: CivId; nextStep: number | null } | null;   // VIC-610, ARCH-560
  retiredTurn: Turn | null;
  spaceComponents: Record<CivId, Record<ProjectId, CityId>>;   // finished components and the city holding each
  warnings: string[];                           // issued warning keys `${civ}:${kind}:${stage}` (VIC-620); sorted
}
export interface HistorySlice {
  turns: TurnRecord[];
  moments: MomentRecord[];                      // every historic moment of the game
  markers: HistoryMarker[];                     // victory-flow.md table 3.13 (VIC-860); never pruned
  owners: string;                               // base64 of one byte per tile (owner + 1) at the last record
}
export interface HistoryMarker {
  turn: Turn;
  kind: 'cityFounded' | 'cityTransferred' | 'cityRazed' | 'wonder' | 'war' | 'peace' | 'religion' | 'greatPerson'
    | 'era' | 'project' | 'eliminated' | 'victory';
  civ: CivId | null;
  other: CivId | null;
  tile: TileIndex | null;
  subject: string | null;                       // content ID, entity ID or `how` as text (table 3.13)
}
export interface TurnRecord {
  turn: Turn;
  ownerDelta: [TileIndex, number][];            // tiles whose owner changed since the last record (owner + 1; 0 = none)
  stats: number[][];                            // stats[civId] in HISTORY_STATS order
}
// HISTORY_STATS: score, science (T10), culture (T10), gold (T10), production (T10), military power,
// cities, population, techs, policies
export interface MomentRecord {
  turn: Turn;
  civ: CivId;
  era: EraId;                                   // the world era when earned (ERA-600)
  moment: MomentId;
  score: number;
  tile: TileIndex | null;
  subject: string | null;                       // content ID or entity ID as text, for the timeline
}

// ===== rules/memory/slice.ts =====
export type AISlice = Record<CivId, AIMemory>;  // every AI-controlled civ
export interface AIMemory {
  focus: 'domination' | 'science' | 'culture' | null;   // null for city-states, Free Cities, barbarians
  focusTurn: Turn;
  posture: 'peace' | 'buildup' | 'attack' | 'defend';
  postureSince: Turn;
  postureBeforeDefend: 'peace' | 'buildup' | 'attack' | null;
  warTarget: CivId | null;
  plannedWar: { target: CivId; declareTurn: Turn; reason: I18nKey } | null;   // read by DIP (ARCH-550)
  operation: AIOperation | null;
  defensiveWars: CivId[];                       // sorted
  motivation: Record<CivId, number>;            // integer war motivation per known civ; read by DIP
  cityPlans: Record<CityId, Record<TileIndex, DistrictTypeId | WonderId>>;
  settleTargets: TileIndex[];
  researchTarget: TechId | null;
  timers: Record<string, Turn>;                 // named next-allowed turns, keys documented in ai.md
  numbers: Record<string, number>;              // named integer memory, keys documented in ai.md
}
export interface AIOperation {
  kind: 'siege' | 'landing' | 'supportAlly';
  target: CivId;
  targetCity: CityId | null;
  stage: 'gather' | 'march' | 'embark' | 'sail' | 'land' | 'siege';
  units: UnitId[];
  rally: TileIndex;
  started: Turn;
  startPower: number;
  lastProgressTurn: Turn;
}
```

Initial values: `createGame` sets every slice through the owning system's `init` (ARCH-490), with the values the owning design document lists; otherwise maps start empty (`{}`), arrays empty, counters 0; `meta.turn = 1`, `meta.phase = 'player'` (`'ai'` in a spectator game), `meta.activeCiv = 0`.

Systems without a slice keep their state in the core, in the fields Table 3.6 assigns to them: `map`, `mapgen` (generates `map`; keeps nothing), `visibility` (`Civ.explored`, `Civ.seen`), `tiles` (tile improvements, roads), `movement`, `units` and `combat` (`Unit`, city combat fields), `cities` (`City`, territory fields of `Tile`, economy fields of `Civ` other than `gold` and `faith`, which only the engine helpers `addGold` and `addFaith` write, ARCH-450), `abilities` (nothing; reads state) and `turn` (`meta`, `log`). Derived quantities (visible tiles, yields, housing, amenities and their luxury allocation, strategic-resource slots and shortages, adjacency, unit levels, pending promotions, score, attitude totals, great-person auras, great-work slots) are never stored.

### 3.7 Ruleset outline

The converted ruleset (`src/data/types.ts`). The field lists of each definition come from the owning design document's data tables (Table 3.7b), which win over this outline on a definition's fields, and are fixed by its schema; this outline fixes the `Ruleset` keys, the data files, the ID types and these common fields: every definition has `id`, every unlockable has `tech: TechId | null`, every content entry that grants bonuses has `effects: Effect[]`, and every amount is already in `T10`, every movement value in `Q4` (one exception: the `amount` of the effect kind `moves.trainedHere` has schema type `int`, whole MP, and is copied unchanged into `Unit.movesBonus`, civilizations.md table 3.12 and CIV-530).

```ts
export interface Ruleset {
  version: string;
  hash: string;
  terrains: Record<TerrainId, TerrainDef>;               // terrains.json (TILE)
  features: Record<FeatureId, FeatureDef>;               // features.json (TILE)
  resources: Record<ResourceId, ResourceDef>;            // resources.json (TILE)
  improvements: Record<ImprovementId, ImprovementDef>;   // improvements.json (TILE)
  units: Record<UnitTypeId, UnitDef>;                    // units.json (UNIT)
  unitClasses: Record<UnitClassId, UnitClassDef>;        // unit-classes.json (UNIT)
  promotions: Record<PromotionId, PromotionDef>;         // promotions.json (UNIT)
  abilities: Record<AbilityId, AbilityDef>;              // abilities.json (per row: UNIT, TRADE, TILE, DIP); the
                                                         // tech-unlocked abl.* permissions, unrelated to system 210
                                                         // `abilities` (civilisation special handlers)
  districts: Record<DistrictTypeId, DistrictDef>;        // districts.json (DIST)
  buildings: Record<BuildingId, BuildingDef>;            // buildings.json (DIST)
  wonders: Record<WonderId, WonderDef>;                  // wonders.json (DIST)
  projects: Record<ProjectId, ProjectDef>;               // projects.json (DIST, VIC)
  techs: Record<TechId, TechDef>;                        // techs.json (TECH)
  eras: Record<EraId, EraDef>;                           // eras.json (ERA)
  moments: Record<MomentId, MomentDef>;                  // moments.json (ERA)
  dedications: Record<DedicationId, DedicationDef>;      // dedications.json (ERA)
  policyTrees: Record<PolicyTreeId, PolicyTreeDef>;      // policies.json (POL)
  policies: Record<PolicyId, PolicyDef>;                 // policies.json (POL)
  beliefs: Record<BeliefId, BeliefDef>;                  // beliefs.json (REL; pantheons included)
  religions: Record<ReligionId, ReligionDef>;            // religions.json (REL; name and symbol pool)
  greatPersonClasses: Record<GreatPersonClassId, GreatPersonClassDef>;   // great-people.json (GP)
  greatPeople: Record<GreatPersonId, GreatPersonDef>;    // great-people.json (GP)
  civs: Record<CivTypeId, CivDef>;                       // civs.json (CIV)
  leaders: Record<LeaderId, LeaderDef>;                  // civs.json (CIV)
  cityStates: Record<CityStateTypeId, CityStateDef>;     // city-states.json (CS)
  cityStateKinds: Record<CityStateKind, CityStateKindDef>;   // city-states.json (CS); CityStateKind = 'scientific' |
                                                         // 'cultural' | 'religious' | 'trade' | 'militaristic' | 'industrial'
  quests: Record<QuestKindId, QuestDef>;                 // city-states.json (CS)
  attitudeModifiers: Record<AttitudeModifierId, AttitudeModifierDef>;  // diplomacy.json (DIP)
  promises: Record<PromiseKindId, PromiseDef>;           // diplomacy.json (DIP)
  casusBelli: Record<CasusBelliId, CasusBelliDef>;       // diplomacy.json (DIP)
  naturalWonders: Record<NaturalWonderId, NaturalWonderDef>;   // natural-wonders.json (WORLD)
  villageRewards: Record<VillageRewardId, VillageRewardDef>;   // village-rewards.json (WORLD)
  factions: Record<FactionId, FactionDef>;               // factions.json (WORLD, LOY): barbarians, Free Cities
  difficulties: Record<DifficultyId, DifficultyDef>;     // difficulties.json (VIC)
  mapSizes: Record<MapSizeId, MapSizeDef>;               // maps.json (MAP)
  mapTypes: Record<MapTypeId, MapTypeDef>;               // maps.json (MAP)
  palette: { primary: string; secondary: string }[];     // civs.json (CIV, ART): civ colours
  ai: AIRuleset;                                         // ai.json (AI): ai.md tables 3.3 to 3.18 and list-valued constants
  constants: Constants;                                  // generated from data/rules/constants/*.json (ARCH-760)
  order: Record<string, string[]>;                       // per category, file order (ARCH-770)
}
```

**Table 3.7b: who fixes each definition's fields**

| Definition | Fixed by |
|---|---|
| `TerrainDef`, `FeatureDef`, `ResourceDef`, `ImprovementDef` | tiles-improvements.md table 3.13 |
| `UnitDef` | units-combat.md tables 3.1 and 3.2 (including `goldPurchase`, CITY-700, and `trader: boolean`, trade.md section 6), civilizations.md table 3.4 for unique units |
| `UnitClassDef`, `PromotionDef` | units-combat.md tables 3.3 and 3.5 |
| `AbilityDef` | content-registry.md table 3.17 (`id`, `tech`; the behaviour is the owning document's rule) |
| `DistrictDef`, `BuildingDef` (including `goldPurchase`, CITY-700), `WonderDef` | districts-buildings-wonders.md table 3.12; civilizations.md tables 3.4b and 3.5 for uniques |
| `ProjectDef` | a union on `kind`: `'district'` per districts-buildings-wonders.md table 3.12; `'victory'` is victory-flow.md table 3.7's `VictoryProjectDef` (including `requiresPolicies`, `requiresEraIndex`, `oncePerCiv`, `onePerCivQueued`, `onePerCityGroup`), with culture-policies.md table 3.8's `proj.utopia` row |
| `TechDef` | technology.md table 3.2 |
| `EraDef`, `MomentDef`, `DedicationDef` | eras-ages.md table 3.7 |
| `PolicyTreeDef`, `PolicyDef` | culture-policies.md table 3.8 |
| `BeliefDef`, `ReligionDef` | religion.md table 3.10 |
| `GreatPersonClassDef`, `GreatPersonDef` | great-people.md table 3.7 |
| `CivDef`, `LeaderDef` | civilizations.md table 3.14 (`CivDef.startBias`: map.md table 3.10) |
| `CityStateDef`, `CityStateKindDef`, `QuestDef` | city-states.md table 3.7 |
| `AttitudeModifierDef`, `PromiseDef`, `CasusBelliDef` | diplomacy.md table 3.13 |
| `NaturalWonderDef`, `VillageRewardDef` | world.md tables 3.3 and 3.2 |
| `FactionDef` | content-registry.md table 3.21 (`id`; the behaviour is world.md's and loyalty.md's) |
| `DifficultyDef` | victory-flow.md table 3.4 |
| `MapSizeDef`, `MapTypeDef` | map.md tables 3.1 and 3.2 |
| `AIRuleset` | ai.md tables 3.3 to 3.18 |

### 3.8 Effects

```ts
// ===== src/rules/effects/types.ts =====
export type EffectParam =                                // JSON values: lists (`self.class {in: [...]}`, `district:
  | string | number | boolean | null                     // [...]`, `classes: [...]`) and objects (the `building` grant's
  | EffectParam[] | { [key: string]: EffectParam };      // `cities: {kind: 'target'}`) included
export interface Effect {
  kind: EffectKindId;                                    // generated union (Table 3.4)
  scope: EffectScope;
  params: Record<string, EffectParam>;                   // checked by the kind's schema
  when: Condition[];                                     // all must hold; [] = always
}
export type EffectScope =
  | 'civ' | 'allCities' | 'thisCity' | 'capital' | 'citiesInRange'
  | 'units' | 'unitsInRange' | 'thisTile' | 'adjacentTiles';
export interface Condition { kind: ConditionKindId; params: Record<string, EffectParam> }
export type EffectSourceKind =                           // order = flat-addition order (ARCH-470)
  | 'system' | 'difficulty' | 'civAbility' | 'leaderAbility' | 'uniqueUnit' | 'uniqueBuilding' | 'tech'
  | 'policy' | 'policyTree' | 'pantheon' | 'belief' | 'building' | 'district' | 'wonder' | 'naturalWonder'
  | 'greatPerson' | 'greatWork' | 'dedication' | 'age' | 'cityState' | 'alliance' | 'tradeRoute'
  | 'promotion' | 'loyalty' | 'amenities';
export interface EffectSource { kind: EffectSourceKind; id: string; civ: CivId | null; city: CityId | null }
export interface ActiveEffect { effect: Effect; source: EffectSource }
export type EffectTarget =
  | { kind: 'civ'; civ: CivId }
  | { kind: 'city'; city: CityId }
  | { kind: 'unit'; unit: UnitId }
  | { kind: 'tile'; tile: TileIndex; civ: CivId };
export type EffectProvider = (state: Readonly<GameState>, ctx: RulesContext, target: EffectTarget) => ActiveEffect[];
```

**Tile targets.** An effect with a city scope (`allCities`, `thisCity`, `capital`) applies to a tile target `{ kind: 'tile', tile, civ }` exactly when the tile is owned by a city in that scope (religion.md table 3.9, TILE-200); `collectEffects` for a tile target therefore includes the city-scoped effects of the tile's owning city.

Initial effect-kind families (each design document defines the exact kinds and parameters it uses in its own table, and its rules work package adds them as add-only files, ARCH-470 and Table 3.2; this list is not exhaustive): `yield.flat`, `yield.pct`, `yield.perImprovement`, `adjacency.flat`, `housing.flat`, `amenity.flat`, `growth.pct`, `production.pct` (by item class), `cost.pct` (by item class and currency; cities.md table 3.16 lists the classes, `inquisition` included, REL table 3.9), `purchase.allow`, `specialist.yield`, `luxury.reach`, `border.pct` (CITY), `gpp.flat`, `gpp.pct`, `combat.strength`, `moves.flat`, `moves.ignoreTerrain` (TILE-350), `moves.trainedHere` (CIV-530), `sight.flat`, `vision.grant` (MAP-940: `{ extent: 'territory' | 'full', giver }`, scope `civ`), `heal.flat`, `xp.pct`, `charges.flat`, `resource.copy` (TILE-450), `eureka.pct` (TECH-410), `loyalty.flat`, `loyalty.pressurePct` (LOY-120; loyalty pressure only), `religionPressure.pct` (REL-580; religious pressure only), `tradeRoute.capacity`, `tradeRoute.yield`, `tradeRoute.plunderImmune` (TRADE-730), `influence.flat` and `influence.pct` (the envoy family, CS-300), `policy.free`, `unitCap.flat`, `grant` (one-shot, ARCH-450), `special` (ARCH-470).

### 3.9 Command catalogue

Each owner exports a payload map and its corresponding discriminated union from `commands.ts`; the common command envelope lives in `rules/engine/commands.ts`.

Every command has `type` and `civ` (the acting civilisation) besides the payload. "Own" means the referenced entity must belong to `civ`. "Out of turn" commands are accepted when it is not `civ`'s turn. Tables without an "Out of turn" column hold only in-turn commands. Each design document specifies the validation rules and effects in detail; these tables fix names, owners and payloads.

**Turn and meta**

| Command | Owner | Payload | Out of turn | Effect |
|---|---|---|---|---|
| `EndTurn` | turn | `force: boolean` | no | Ends `civ`'s turn (ARCH-500); refused while a hard blocker exists, or any blocker when `force` is false (Table 3.11b); the last civilisation's `EndTurn` runs `processRound` |
| `Retire` | turn | — | no | Human only: records the defeat (VIC); `phase` becomes `'ended'` |
| `ContinueAfterVictory` | turn | — | yes (phase `'ended'`) | Human, alive, after a victory: resumes play from `victory.resume` (ARCH-560) |
| `Debug` | turn | `op: DebugOp` | yes | Only when `ctx.options.allowDebug` (ARCH-420) |
| `SetAIMemory` | memory | `memory: AIMemory` | no | Replaces `state.ai[civ]` (ARCH-550); issued only by the AI planner (for the human only during `autoplay`) |

```ts
export type DebugOp =                       // every op acts as described, without the gates of normal commands
  | { kind: 'revealMap' }
  | { kind: 'grantTech'; tech: TechId }
  | { kind: 'setGold'; amount: T10 }                          // through addGold (ARCH-450)
  | { kind: 'setFaith'; amount: T10 }                         // through addFaith
  | { kind: 'addCulture'; amount: T10 }
  | { kind: 'spawnUnit'; unitType: UnitTypeId; tile: TileIndex; owner: CivId }
  | { kind: 'removeUnit'; unit: UnitId }
  | { kind: 'setPopulation'; city: CityId; population: number }   // through cities' setPopulation (cause 'debug')
  | { kind: 'setHp'; unit: UnitId; hp: number }
  | { kind: 'setXp'; unit: UnitId; xp: number }               // through units' setUnitXp: xp = clamp(xp, 0, XP_MAX),
                                                              // PromotionAvailable when the level rises (UNIT-840; ruling E10)
  | { kind: 'meet'; other: CivId }
  | { kind: 'declareWar'; a: CivId; b: CivId }                // DIP-300 effects without its gates (UI table 3.19)
  | { kind: 'propose'; from: CivId; to: CivId; terms: ProposalTerms }   // a pending Proposal to the human (ARCH-410)
  | { kind: 'setVillageOffer'; civ: CivId; tile: TileIndex; unit: UnitId; options: VillageRewardId[] }   // WORLD-530
  | { kind: 'freeCityOffer'; city: CityId; to: CivId }        // transfers the city to the Free Cities civilisation when
                                                              // it is not one, then LOY-620 with T = `to`
  | { kind: 'setResearchProgress'; civ: CivId; tech: TechId; progress: T10 }   // TEST-210; does not complete it
  | { kind: 'addAttitudeModifier'; civ: CivId; other: CivId; key: AttitudeModifierId; value: T10 }   // DIP-110
  | { kind: 'completeItem'; city: CityId; item: QueueItem }   // completes as the production step does, normal events
  | { kind: 'setItemProgress'; city: CityId; item: QueueItem; progress: T10 }   // does not complete it
  | { kind: 'setCityHp'; city: CityId; hp: number; wallHp: number };   // combat's initCityDefense(city, wallHp), then
                                                              // setCityHp(city, hp)
```

The debug ops are owned by the `turn` system, which calls the owning systems' exports (for example cities' `setPopulation`, units' `setUnitXp`, combat's `initCityDefense` and `setCityHp`, and districts' and wonders' exports, through which `completeItem` and `setItemProgress` reach district and wonder items, DIST-970) or emits the owning system's normal events; a recipe or test that needs another op gets it through a contract work package (TEST-210).

**Units, movement and combat**

| Command | Owner | Payload | Effect |
|---|---|---|---|
| `MoveUnit` | movement | `unit` (own), `path: TileIndex[]` | Moves step by step along `path` (the first step adjacent to the unit, each step adjacent to the previous); stops when movement runs out, when a step becomes illegal or when UNIT says movement ends (zone of control, embarking); embarks and disembarks by moving; entering a lone enemy civilian's tile captures or destroys it; entering a camp, village or trader triggers WORLD and TRADE reactions; any unmoved remainder becomes a `goto` order |
| `SwapUnits` | movement | `unit` (own), `other: UnitId` (own, adjacent) | Swaps two units of the same layer when each can enter the other's tile |
| `MeleeAttack` | combat | `unit` (own), `target: TileIndex` (adjacent) | Melee attack on the unit, city or Encampment there; may capture a city (UNIT, CITY) |
| `RangedAttack` | combat | `unit` (own), `target: TileIndex` | Ranged or bombard attack on a visible target in range |
| `CityStrike` | combat | `city` (own), `target: TileIndex` | City ranged strike (walls standing, once per turn) |
| `EncampmentStrike` | combat | `district: TileIndex` (own Encampment), `target: TileIndex` | Encampment ranged strike |
| `SetUnitOrder` | units | `unit` (own), `order: 'none' \| 'skip' \| 'sleep' \| 'fortify' \| 'alert' \| 'heal' \| 'explore' \| 'automate'` | Sets or clears a standing order; `automate` is builder or trader automation (B12) |
| `Promote` | units | `unit` (own), `promotion: PromotionId` | Takes a promotion |
| `UpgradeUnit` | units | `unit` (own) | Upgrades in place to the newest buildable unit of its line for gold (UNIT-910: same `UnitId`). "Upgrade all" is a UI macro of several commands |
| `DisbandUnit` | units | `unit` (own) | Removes the unit |
| `ActivateGreatPerson` | greatpeople | `unit` (own great person) | Uses the great person's ability on its tile; General and Admiral retire |
| `SpreadReligion` | religion | `unit` (own missionary), `city: CityId` | Spreads to a city the missionary is in or next to |
| `StartTradeRoute` | trade | `unit` (own idle trader), `destination: CityId` | Starts a route from the trader's home city |
| `ChangeTradeRoute` | trade | `route: RouteId` (own), `destination: CityId` | Re-targets a route after its lock |
| `CancelTradeRoute` | trade | `route: RouteId` (own) | Ends the route once `turn >= lockedUntil` (else `ERR_TRADE_LOCKED`), through TRADE-440 with cause `changed` and `otherCiv` null; the Trader goes idle at its home city (TRADE-430, trade.md table 3.8). UI-550's Reassign sends it, then `RehomeTrader` and `StartTradeRoute` |
| `RehomeTrader` | trade | `unit` (own idle trader), `city: CityId` (own) | Moves the trader's home city |

**Tiles and builders**

| Command | Owner | Payload | Effect |
|---|---|---|---|
| `BuildImprovement` | tiles | `unit` (own), `improvement: ImprovementId` | Builds on the unit's tile with a charge (builders; units with build charges such as the Legion) |
| `BuildRoad` | tiles | `unit` (own) | Builder road action (whole turn, no charge), or a Legion road charge |
| `RemoveFeature` | tiles | `unit` (own) | Chops or clears the feature on its tile with a charge; yield to the owning city |
| `HarvestResource` | tiles | `unit` (own) | Harvests the bonus resource on its tile with a charge |
| `RepairImprovement` | tiles | `unit` (own) | Repairs the pillaged improvement on its tile (no charge) through `repairImprovementAt` (TILE-940, TILE-945) |
| `Pillage` | districts | `unit` (own), `tile: TileIndex` (own tile, or an adjacent land tile for a naval coastal raid) | Pillages the improvement, district or building there (calls tiles' `pillageImprovement` for improvements and units' `healUnit` for the heal); sets the unit's `moves`, `pillagedTurn` and `fortifyTurns` (UNIT-970, Table 3.6) |

**Cities**

| Command | Owner | Payload | Effect |
|---|---|---|---|
| `FoundCity` | cities | `unit` (own Settler) | Founds a city on the unit's tile |
| `SetQueue` | cities | `city` (own), `items: QueueItem[]`, `repeat: boolean` | Replaces the production queue; the first time a district or wonder item for a tile appears, its site is created, and a district's cost locked, through districts' `placeDistrictSite` or wonders' `placeWonderSite` (Table 3.1b; a wonder's cost is fixed, DIST-830); when `placeWonderSite` returns a moved site's old tile, the wonder's items pointing there are removed from every queue of the civilization, and a queue left empty emits `QueueEmpty` (CITY-580, DIST-770) |
| `PurchaseItem` | cities | `city` (own), `item: QueueItem`, `currency: 'gold' \| 'faith'` | Buys a unit, a building or a repair item now (repairs with gold only, DIST-670; districts, wonders and projects cannot be bought, ruling A5); item gates apply (ARCH-465) |
| `PurchaseTile` | cities | `city` (own), `tile: TileIndex` | Buys an unowned tile touching the city's territory |
| `LockTile` | cities | `city` (own), `tile: TileIndex`, `lock: boolean` | `true`: work and lock the tile; `false`: unlock it (the citizen manager reassigns) |
| `SetSpecialists` | cities | `city` (own), `district: TileIndex`, `count: number` (-1 to the district's slots) | `count >= 0` sets and locks that many specialists; `-1` removes the lock (CITY-320) |
| `SetCityFocus` | cities | `city` (own), `focus: CityFocus` | Citizen manager focus (CITY-240) |
| `SwapTile` | cities | `tile: TileIndex`, `toCity: CityId` (own, within reach) | Moves a tile between two own cities |
| `RenameCity` | cities | `city` (own), `name: string` | 1 to `CITY_NAME_MAX` UTF-16 code units after trimming |
| `ResolveCapture` | cities | `city` (own, pending `captureChoice`), `choice: 'keep' \| 'raze' \| 'liberate'` | Keep, raze or liberate (CITY) |
| `LaunchInquisition` | religion | `city` (own) | Faith-bought Inquisition city action |

**Empire**

| Command | Owner | Payload | Out of turn | Effect |
|---|---|---|---|---|
| `SetResearch` | tech | `queue: TechId[]` | no | Sets the research queue; `[0]` is researched now |
| `AdoptPolicy` | culture | `policy: PolicyId` | no | Adopts a policy, spending a free policy first, else culture |
| `ChooseDedication` | eras | `dedications: DedicationId[]` | no | Resolves a pending dedication choice (1, or 2 in a Heroic age) |
| `FoundPantheon` | religion | `belief: BeliefId` | no | |
| `FoundReligion` | religion | `religion: ReligionId`, `name: string \| null`, `holyCity: CityId`, `beliefs: BeliefId[]` | no | Founder and follower belief |
| `EnhanceReligion` | religion | `beliefs: BeliefId[]` | no | Worship and enhancer belief |
| `RecruitGreatPerson` | greatpeople | `person: GreatPersonId` | no | Claims an offered person whose cost the civ's points meet |
| `PassGreatPerson` | greatpeople | `person: GreatPersonId` | no | Declines an offered person, keeping points |
| `PatronizeGreatPerson` | greatpeople | `person: GreatPersonId`, `currency: 'gold' \| 'faith'` | no | Buys the missing points |
| `ChooseVillageReward` | world | `reward: VillageRewardId` | no | Resolves the pending village offer |
| `AnswerFreeCity` | loyalty | `city: CityId`, `accept: boolean` | no | Accepts or rejects a Free City joining |
| `SendEnvoy` | citystates | `cityState: CivId`, `count: number` | no | Places unspent envoys |
| `LevyMilitary` | citystates | `cityState: CivId` | no | The suzerain levies the city-state's military units for gold (CS-700) |
| `SetPin` | districts | `tile: TileIndex`, `kind: DistrictTypeId \| WonderId \| null` | yes | Sets or clears a planning pin on an explored tile (DIST-940); never affects rules. A human `SetPin` during the AI phase is queued by the controller until the phase ends (ARCH-520) |

**Diplomacy**

| Command | Owner | Payload | Out of turn | Effect |
|---|---|---|---|---|
| `Propose` | diplomacy | `to: CivId`, `terms: ProposalTerms` | no | To an AI civilisation: accepted or rejected at once by DIP/CS acceptance rules; to the human: becomes a pending `Proposal` (ARCH-410) |
| `RespondProposal` | diplomacy | `proposal: ProposalId`, `accept: boolean` | no | The human answers a pending proposal |
| `DeclareWar` | diplomacy | `target: CivId` | no | Declares war (casus belli computed by DIP); pacts, alliances and suzerain city-states join |
| `Denounce` | diplomacy | `target: CivId` | no | |
| `CancelTreaty` | diplomacy | `target: CivId`, `kind: 'friendship' \| 'defensivePact' \| 'alliance'` | no | Gives notice on that treaty (DIP); replaces the former `CancelAlliance` |

```ts
// ===== rules/diplomacy/commands.ts (types used by Propose and Deal) =====
export type DealItem =
  | { kind: 'gold'; amount: T10 }
  | { kind: 'goldPerTurn'; amount: T10 }
  | { kind: 'resource'; resource: ResourceId }        // one source for the deal's duration
  | { kind: 'openBorders' }
  | { kind: 'city'; city: CityId };                   // peace terms only
export type ProposalTerms =
  | { kind: 'deal'; give: DealItem[]; take: DealItem[] }    // give = proposer's items; a gift has take = []
  | { kind: 'peace'; give: DealItem[]; take: DealItem[] }
  | { kind: 'friendship' }
  | { kind: 'defensivePact' }
  | { kind: 'alliance' }
  | { kind: 'jointWar'; target: CivId; give: DealItem[] }   // give: the proposer's payment (DIP-600, UI-640)
  | { kind: 'promise'; promise: PromiseKindId }            // proposer asks the recipient to promise
  | { kind: 'demand'; take: DealItem[] };
```

### 3.10 Event catalogue

Each owner exports a payload map and its corresponding discriminated union from `events.ts`; the common event envelope lives in `rules/engine/events.ts`.

The victory outcome payload field on `VictoryAchieved` and `GameEnded` is `victoryType`, distinct from the event envelope's `type`. `GameEnded.victoryType` is null when no victory was recorded.

`EffectGranted` imports the shared effect payload types from `rules/effects/types.ts` as types only; the engine does not import effect implementations.

Every event has `type`, `seq`, `turn` and `seenBy` besides the payload (ARCH-380 to ARCH-400). Where a specific event and a generic engine event describe one change (`CityRevolted`, `FreeCityJoined` or the capture with `CityTransferred`; `CityRazed` with `CityRemoved`), the system emits the specific event first, then calls the engine helper that emits the generic one; notifications use the specific event, rendering and history the generic one. Consumers: **A** animation, **S** sound, **N** notification or turn summary, **R** history, replay map or timeline, **D** render dirty flags. "Log" = kept in `state.log`.

**Turn, map and visibility**

| Event | Owner | Payload | Log | Consumers |
|---|---|---|---|---|
| `GameCreated` | turn | `seed: string` | yes | R |
| `RoundStarted` | turn | `turn` (the turn being closed) | no | — |
| `TurnStarted` | turn | `turn` | yes | N, S |
| `CivTurnStarted` | turn | `civ` | no | — |
| `CivTurnEnded` | turn | `civ` | no | — |
| `TilesRevealed` | visibility | `civ, tiles: TileIndex[], unit: UnitId \| null` (the moving or created unit, MAP-970; null for refreshes and `revealTiles`) | no | A, D |
| `VisibilityChanged` | visibility | `civ` | no | D |
| `TileChanged` | engine | `tile, fields: ('feature' \| 'resource' \| 'improvement' \| 'pillaged' \| 'road' \| 'owner' \| 'district' \| 'wonder' \| 'camp' \| 'village')[]` | no | D |
| `DebugApplied` | turn | `op: DebugOp['kind']` | yes | — |

**Units and combat**

| Event | Owner | Payload | Log | Consumers |
|---|---|---|---|---|
| `UnitCreated` | engine | `unit, owner, unitType, tile, cause: 'trained' \| 'purchased' \| 'start' \| 'spawned' \| 'reward' \| 'greatPerson' \| 'gift' \| 'levy' \| 'rebel' \| 'ability' \| 'upgraded' \| 'debug'` (`upgraded`: emitted by UNIT-910 for the same `UnitId` after `UnitUpgraded`) | yes | A, N, R |
| `UnitMoved` | movement, including when combat calls movement's export `moveUnitTo` (cause `advance`, UNIT-580; cause `order`, the capture move-in of a `MeleeAttack` capture, UNIT-740 and UNIT-750; an advance that captures keeps cause `advance`); also trade (cause `route`, TRADE-150, TRADE-440, TRADE-445, TRADE-450, TRADE-600) | `unit, owner, path: TileIndex[]` (the tiles entered, in order, excluding the start, ART-780), `embarked: boolean, cause: 'order' \| 'goto' \| 'automation' \| 'route' \| 'expelled' \| 'advance'` (`advance`: UNIT-580) | no | A, S, N |
| `UnitsSwapped` | movement | `a: UnitId, b: UnitId` | no | A |
| `UnitOrderChanged` | units | `unit, from: UnitOrder['kind'] \| 'none', order: UnitOrder['kind'] \| 'none'` | no | A, N |
| `CombatResolved` | combat | `kind: 'melee' \| 'ranged' \| 'bombard' \| 'cityStrike' \| 'encampmentStrike'`, `attacker: Combatant`, `defender: Combatant`, `rolls: number[]`, `wallsDamage: number` | yes | A, S, N, R |
| `UnitRemoved` | engine | `unit, owner, unitType, tile, cause: 'killed' \| 'disbanded' \| 'consumed' \| 'deficit' \| 'plundered' \| 'cityLost' \| 'eliminated' \| 'expired' \| 'debug'`, `by: CivId \| null` (an upgrade removes nothing, UNIT-910) | yes | A, S, N |
| `UnitCaptured` | engine | `unit, from: CivId, to: CivId, tile` | yes | A, N |
| `UnitPromoted` | units | `unit, promotion` | yes | A, S |
| `PromotionAvailable` | units | `unit`; emitted by `gainXp`, by `grantPromotionLevel` (UNIT-860), and by `setUnitXp` for the debug op `setXp` (ruling E10), when the level rises (UNIT-840), never by a round step | no | N |
| `UnitUpgraded` | units | `unit, from: UnitTypeId, to: UnitTypeId, gold: T10` | yes | A, S, N |
| `UnitHealed` | units | `unit, amount: number` | no | A |
| `ResourceShortage` | units | `civ, resource, missingSlots: number` | yes | N |
| `SackTriggered` | combat | `city, unit` (a barbarian meets UNIT-740's capture condition; emitted by the handler of that command: movement for `MoveUnit`, combat for `MeleeAttack` and the advance; world reacts, WORLD-330) | no | — |

`Combatant = { kind: 'unit' | 'city' | 'district'; id: number; civ: CivId; tile: TileIndex; unitType: UnitTypeId | null; strength: number; hpBefore: number; damage: number; hpAfter: number; xp: number; killed: boolean }`; `unitType` is the unit's type for `kind: 'unit'` and null for cities and districts, so reactions can read a killed unit's type after its removal (POL-540, POL-550).

**Tiles, cities, districts and wonders**

| Event | Owner | Payload | Log | Consumers |
|---|---|---|---|---|
| `ImprovementBuilt` | tiles | `tile, improvement, civ, unit: UnitId \| null` (null when `placeImprovement` emits it, TILE-565) | yes | A, S, D |
| `RoadBuilt` | tiles | `tile, by: 'builder' \| 'trader' \| 'legion' \| 'city'` | no | D |
| `FeatureRemoved` | tiles | `tile, feature, city: CityId \| null, gained: YieldAmounts` | yes | A, D |
| `ResourceHarvested` | tiles | `tile, resource, city: CityId \| null, gained: YieldAmounts` | yes | A, D |
| `ImprovementRepaired` | tiles | `tile, improvement` | yes | D, N |
| `Pillaged` | districts | `tile, target: 'improvement' \| 'district' \| 'building', id: string, by: CivId, unit: UnitId, loot: YieldAmounts, healed: number` | yes | A, S, N |
| `CityFounded` | cities | `city, civ, tile` | yes | A, S, N, R |
| `CityGrew` | cities | `city, population` | yes | N |
| `CityStarved` | cities | `city, population` | yes | N |
| `PopulationChanged` | cities | `city, from: number, to: number, cause: 'growth' \| 'grant' \| 'starvation' \| 'settler' \| 'capture' \| 'sack' \| 'debug'`; emitted for every population change, including those made through `setPopulation` (WORLD-330 sack, the debug op); religion adds `GROWTH_PRESSURE` for each citizen of a rise and recomputes followers on it (REL-520, REL-550) | no | D |
| `QueueEmpty` | cities | `city` | no | N |
| `ItemProduced` | cities | `city, item: QueueItem, unit: UnitId \| null` | yes | N |
| `ItemPurchased` | cities | `city, item: QueueItem, currency: 'gold' \| 'faith', cost: T10, unit: UnitId \| null` (the bought unit, REL-630) | yes | S |
| `TileClaimed` | cities | `city, tile, cause: 'culture' \| 'growth' \| 'purchase' \| 'wonder' \| 'reward' \| 'founding'` | yes | A, D, N |
| `TileSwapped` | cities | `tile, from: CityId, to: CityId` | no | D |
| `CityRenamed` | cities | `city` | yes | D |
| `CityTransferred` | engine | `city, from: CivId, to: CivId, how: CityAcquisition['how'], originalCapital: boolean` | yes | A, S, N, R |
| `CaptureChoiceRequired` | cities | `city, civ, options` | no | N |
| `CityRazed` | cities | `city, civ, tile` | yes | A, S, N, R |
| `CityRemoved` | engine | `city, owner, tile` | yes | D |
| `CitySacked` | world | `city, by: CivId, goldLost: T10, populationLost: number` | yes | A, N |
| `CapitalMoved` | cities | `civ, from: CityId \| null, to: CityId` | yes | N |
| `WallsDestroyed` | combat | `city` | yes | A, S, N |
| `DistrictPlaced` | districts | `city, district: DistrictTypeId, tile, cost: T10` | yes | D |
| `DistrictCompleted` | districts | `city, district, tile, adjacency?` (T10 own adjacency at completion for districts with an adjacency yield; WP-102a, ERA-210) | yes | A, S, N |
| `BuildingCompleted` | districts | `city, building, tile` | yes | N |
| `DistrictRepaired` | districts | `tile, building: BuildingId \| null` | yes | D, N |
| `DistrictCaptured` | combat | `tile, by: CivId` | yes | A, N |
| `ProjectStarted` | cities | `city, project` | yes | N |
| `ProjectCompleted` | cities | `city, project, civ` | yes | S, N, R |
| `WonderPlaced` | wonders | `city, wonder, tile` | yes | D, N |
| `WonderCompleted` | wonders | `city, wonder, tile, civ` | yes | A, S, N, R |
| `WonderLost` | wonders | `city, wonder, to: CivId, refund: T10` | yes | N |
| `WonderRaceWarning` | wonders | `civ, wonder, rival: CivId, turnsLeft: number` | yes | N |
| `TreasuryShortfall` | cities | `civ, shortfall: T10` | yes | N |
| `EffectGranted` | engine | `target: EffectTarget, effect: Effect, source: EffectSource`. Great Person research uses source `greatPerson`, `science {pct, perMountain, perNaturalWonder}` for a city, or `grant {kind: 'eureka', tech}` / `grant {kind: 'randomEureka', eras, count}` for a city or civilization (GP-730, GP-770). Great Person range grants use `grant {kind: 'promote', levels, domain}` / `grant {kind: 'heal', domain}` with a tile target (GP-780). | no | N |

`YieldAmounts = { food: T10; production: T10; gold: T10; science: T10; culture: T10; faith: T10 }`.

**Technology, eras, culture**

| Event | Owner | Payload | Log | Consumers |
|---|---|---|---|---|
| `TechResearched` | tech | `civ, tech, cause: 'research' \| 'eureka' \| 'free', steelBecameHalfKnown?: true` (present only on the Steel completion that crosses the living-major threshold in TECH-900, measured before and after learning, for UNIT-730) | yes | S, N, R |
| `EurekaTriggered` | tech | `civ, tech, cause: 'trigger' \| 'village' \| 'greatPerson' \| 'alliance' \| 'wonder'` | yes | S, N |
| `ResearchGranted` | tech | `civ, amount: T10, cause: 'greatPerson' \| 'free' \| 'village' \| 'alliance' \| 'wonder'` (the eureka fallback, TECH-470, and great-people.md GP-730's science grant without `amount`, applied by TECH-310; a `science {amount}` grant such as DIST-650's pillage loot emits none) | yes | N |
| `FutureTechResearched` | tech | `civ, count` | yes | N |
| `TreeCompleted` | tech | `civ` | yes | N, R |
| `CivEraEntered` | tech | `civ, era` | yes | N, S |
| `WorldEraCountdown` | eras | `era, startsTurn` | yes | N |
| `WorldEraStarted` | eras | `era` | yes | S, N, R |
| `AgeStarted` | eras | `civ, age, era` | yes | S, N, R |
| `MomentEarned` | eras | `civ, moment, score, tile: TileIndex \| null, subject: string \| null, era: EraId` (the world era, ERA-210) | yes | N, R |
| `DedicationChoiceRequired` | eras | `civ, count` | no | N |
| `DedicationChosen` | eras | `civ, dedications` | yes | — |
| `PolicyAffordable` | culture | `civ` | no | N |
| `PolicyAdopted` | culture | `civ, policy, free: boolean` | yes | S, N |
| `PolicyTreeCompleted` | culture | `civ, tree` | yes | N, R |
| `GreatWorkCreated` | culture | `work: GreatWorkId, civ, city` | yes | N |

**Religion, great people, loyalty**

| Event | Owner | Payload | Log | Consumers |
|---|---|---|---|---|
| `PantheonAvailable` | religion | `civ` | no | N |
| `PantheonFounded` | religion | `civ, belief` | yes | S, N, R |
| `ReligionFoundable` | religion | `civ` | no | N |
| `ReligionFounded` | religion | `civ, religion, holyCity, beliefs` | yes | S, N, R |
| `ReligionEnhanced` | religion | `civ, religion, beliefs` | yes | N |
| `CityConverted` | religion | `city, from: ReligionId \| null, to: ReligionId \| null, cause: 'pressure' \| 'missionary' \| 'inquisition' \| 'founding' \| 'population', by: CivId \| null` (REL-550) | yes | N, D |
| `ReligionSpread` | religion | `unit, civ, city, religion, amount: number` (REL-660) | yes | A, S |
| `InquisitionLaunched` | religion | `city, civ` | yes | N |
| `GreatPersonOffered` | greatpeople | `cls: GreatPersonClassId, people: GreatPersonId[]` | yes | N |
| `GreatPersonAvailable` | greatpeople | `civ, person` | no | N |
| `GreatPersonRecruited` | greatpeople | `civ, person, method: 'points' \| 'gold' \| 'faith' \| 'free', unit: UnitId \| null` | yes | S, N, R |
| `GreatPersonPassed` | greatpeople | `civ, person` | yes | — |
| `GreatPersonActivated` | greatpeople | `civ, person, unit, tile` | yes | A, S, N |
| `LoyaltyWarning` | loyalty | `city, turnsToRevolt: number` | yes | N |
| `CityRevolted` | loyalty | `city, from: CivId` | yes | A, N, R |
| `FreeCityOffer` | loyalty | `city, to: CivId` | no | N |
| `FreeCityJoined` | loyalty | `city, to: CivId` | yes | A, N, R |
| `FreeCityRejected` | loyalty | `city, by: CivId` | yes | N |

**Trade, city-states, diplomacy**

| Event | Owner | Payload | Log | Consumers |
|---|---|---|---|---|
| `TradeRouteStarted` | trade | `route, owner, origin, destination` | yes | S, N |
| `TradeRouteChanged` | trade | `route, destination` | yes | N |
| `TradeRouteEnded` | trade | `route, owner, origin: CityId, destination: CityId, otherCiv: CivId \| null, cause: 'war' \| 'cityLost' \| 'traderLost' \| 'changed' \| 'eliminated'` (ruling E12; `origin` and `destination` as the deleted record held them; `otherCiv` the civilisation trade.md table 3.8 names for the cause: the hostile civilisation for `war`, the new owner or razer of the lost city for `cityLost` (null when TRADE-350 ends the route), the plunderer for `traderLost` (null for other removals), null for `changed`, the eliminated owner for `eliminated`; TRADE-440) | yes | N |
| `TradingPostEstablished` | trade | `civ, city` | yes | N |
| `TraderPlundered` | trade | `unit, owner, by: CivId, gold: T10` | yes | A, N |
| `CityStateMet` | citystates | `cityState: CivId, civ, first: boolean` | yes | N |
| `EnvoysEarned` | citystates | `civ, count, source: 'influence' \| 'era' \| 'quest' \| 'firstMeet' \| 'liberation' \| 'greatPerson'` | yes | N |
| `EnvoysSent` | citystates | `civ, cityState, count` | yes | S |
| `SuzerainChanged` | citystates | `cityState, from: CivId \| null, to: CivId \| null` | yes | N, R |
| `QuestIssued` | citystates | `cityState, civ, quest: Quest` | yes | N |
| `QuestCompleted` | citystates | `cityState, civ, quest: Quest` | yes | S, N |
| `QuestEnded` | citystates | `cityState, civ, quest: Quest, cause: 'impossible' \| 'otherCompleted' \| 'war' \| 'expired'` | yes | N |
| `LevyStarted` | citystates | `cityState, civ, units: UnitId[], gold: T10, until: Turn` (CS-720) | yes | N |
| `LevyEnded` | citystates | `cityState, civ, units: UnitId[], cause: 'expired' \| 'war' \| 'eliminated'` (CS-740) | yes | N |
| `CivsMet` | diplomacy | `a: CivId, b: CivId` | yes | S, N, R |
| `ProposalMade` | diplomacy | `proposal, from, to, terms` | yes | N |
| `ProposalAnswered` | diplomacy | `proposal, from, to, accepted: boolean, reason: I18nKey \| null, gap: T10 \| null` (DIP_REJECT_VALUE) | yes | N |
| `DealConcluded` | diplomacy | `deal, a, b` | yes | N |
| `DealEnded` | diplomacy | `deal, a, b, cause: 'expired' \| 'war' \| 'broken' \| 'resourceLost' \| 'eliminated' \| 'denounced'` | yes | N |
| `WarDeclared` | diplomacy | `aggressor, target, casusBelli, joined: CivId[], reason: I18nKey \| null` | yes | S, N, R |
| `PeaceMade` | diplomacy | `a, b` | yes | S, N, R |
| `Denounced` | diplomacy | `by, target` | yes | N |
| `TreatySigned` | diplomacy | `a, b, kind: 'friendship' \| 'defensivePact' \| 'alliance' \| 'jointWar'`, `target: CivId \| null` (open borders are deal items: `DealConcluded` and `DealEnded` only) | yes | N, R |
| `TreatyEnded` | diplomacy | `a, b, kind: 'friendship' \| 'defensivePact' \| 'alliance', cause: 'expired' \| 'cancelled' \| 'war' \| 'eliminated'` (diplomacy.md uses `cancelled` and `eliminated`) | yes | N |
| `AllianceLevelUp` | diplomacy | `a, b, level` | yes | N |
| `PromiseMade` | diplomacy | `by, to, promise` | yes | N |
| `PromiseBroken` | diplomacy | `by, to, promise` | yes | N |
| `TroopsMassing` | diplomacy | `by, target` | yes | N |
| `AttitudeModifierApplied` | diplomacy | `from: CivId, to: CivId, key: AttitudeModifierId, value: T10` | no | N |

**World and victory**

| Event | Owner | Payload | Log | Consumers |
|---|---|---|---|---|
| `CampCreated` | world | `tile` | yes | D, N |
| `CampAlerted` | abilities | `civ, tile` (POL-560: an Honor civilisation's view of a new camp on an explored tile it does not see, refreshed through `refreshSeenTile`; emitted by `honorCampAlert` right after that refresh; scope `{tiles: [], civs: [civ], global: false}`) | no | N |
| `CampDestroyed` | world | `tile, by: CivId, gold: T10` | yes | A, S, N |
| `BarbarianApproaching` | world | `civ, unit, tile` | no | N |
| `VillageEntered` | world | `tile, civ, unit` | yes | A, S |
| `VillageOfferMade` | world | `civ, tile, options` | no | N |
| `VillageRewardGranted` | world | `civ, tile, reward` | yes | N |
| `NaturalWonderDiscovered` | world | `civ, wonder, first: boolean, unit: UnitId \| null` | yes | A, S, N, R |
| `VictoryWarning` | victory | `civ, kind: 'domination' \| 'science' \| 'culture', stage: 'capitals' \| 'tree' \| 'started' \| 'components' \| 'policies' \| 'utopia', detail: Record<string, number>` (VIC-620, victory-flow.md table 3.8) | yes | S, N |
| `SpaceComponentLost` | victory | `civ, project: ProjectId, city: CityId` (VIC-550) | yes | S, N, R |
| `CivEliminated` | victory | `civ, by: CivId \| null` | yes | S, N, R |
| `VictoryAchieved` | victory | `civ, type, turn` | yes | R |
| `GameEnded` | victory | `winner: CivId \| null, type, humanResult: 'victory' \| 'defeat' \| 'retired' \| 'eliminated' \| 'none'` (`none`: spectator game, VIC-700) | yes | S, R |
| `GameContinued` | turn | `civ` | yes | — |

### 3.11 Round order

**Table 3.11: `processRound` steps** (`src/rules/turn/order.ts`, `ROUND_STEPS`; ARCH-570). A step that the table says "emits" a notification-type event does so for each affected civilisation.

| # | Step | Owner | Contract |
|---|---|---|---|
| 1 | `begin` | turn | Emits `RoundStarted` |
| 2 | `yields` | cities | Computes `RoundScratch.yields` (every city: food, production, gold, science, culture, faith, border culture, great-person points per class, as `Breakdown`s with all effects and providers, including trade-route yields, loyalty and amenity modifiers) and `RoundScratch.civYields` (empire totals plus civilisation-level sources). Stores nothing in `GameState` |
| 3 | `deals` | diplomacy | Per-turn deal deliveries: gold per turn moves between treasuries; traded resources are checked and the 3-turn loss rule, refunds and "broke a deal" applied |
| 4 | `gold` | cities | Adds net gold (income minus building and district maintenance, unit upkeep and city upkeep) to each treasury; a shortfall floors the treasury at 0 and is taken from this round's science in `RoundScratch`; deficit counter and disbanding (CITY) |
| 5 | `growth` | cities | Food storage, growth (`CityGrew`) and starvation (`CityStarved`); growth claims a tile and adds religious pressure through reactions |
| 6 | `production` | cities | Adds production to `queue[0]` of every city; completions in civ-ID then city-ID order: units, buildings, districts, wonders (the first city in this order to complete a wonder gets it; later ones get `WonderLost` and the refund), projects (space components, Utopia), repairs; overflow; repeat; `QueueEmpty`; after all completions, `wonders` emits `WonderRaceWarning` where DIST says so |
| 7 | `research` | tech | Adds science to `queue[0]`; completion, overflow, next queued tech, Future Tech, `TreeCompleted` |
| 8 | `culture` | culture | Adds culture to the pool and `lifetime`; `PolicyAffordable` |
| 9 | `borders` | cities | Adds border culture to each city's store; claims tiles while the store covers the next tile's cost (ruling A9) |
| 10 | `faith` | religion | Adds faith to treasuries; `PantheonAvailable` |
| 11 | `religionSpread` | religion | Pressure from start-of-step majorities (REL turn algorithm), followers, majorities, `CityConverted`; missionary attrition; Inquisition and immunity expiry |
| 12 | `greatPeople` | greatpeople | In order (GP-130): 12.1 auto-recruit (GP-320); 12.2 points added to each pool, or converted to faith with the pool for a closed class (GP-150); 12.3 prophet claims (GP-460); 12.4 `GreatPersonAvailable` notices (GP-360). `religion` reacts to a Great Prophet's `GreatPersonRecruited` (never to `GreatPersonAvailable`) by adding the civilisation to `ReligionSlice.foundable` and emitting `ReligionFoundable` (REL-260) |
| 13 | `loyalty` | loyalty | Loyalty change of every city; revolts (`CityRevolted`), Free City joins and offers |
| 14 | `trade` | trade | Trader shuttle movement and roads laid; trading posts after their run time; routes made invalid are ended |
| 15 | `cityStates` | citystates | In order (CS-950): meeting scan; influence to envoys (`EnvoysEarned`); levy expiry (every city-state record, living or not); then for each living city-state: quest expiry and refill, free upgrades, improvements and repairs, suzerain recomputation |
| 16 | `barbarians` | world | In order (WORLD-050): camp-block expiry; one camp creation attempt; camp spawns (camps by ascending `TileIndex`); Unrest rebels (cities by ascending `CityId`) |
| 17 | `units` | units | Units in ascending ID, in order (UNIT-990): (1) healing (UNIT-780; barbarians per WORLD-310), with `UnitHealed`; (2) fortify counters; (3) resource shortages (UNIT-950); (4) order upkeep (`skip` expires; `alert` and `heal` clear per units-combat.md table 3.13, each clear emitting `UnitOrderChanged`); (5) movement reset (UNIT-250: `maxMoves` recomputed, `moves = maxMoves`, `attacksThisTurn = 0`, `movementLocked = false`). `PromotionAvailable` is a reaction (UNIT-840), not part of this step |
| 18 | `cityDefense` | combat | City and Encampment healing unless besieged, wall regeneration |
| 19 | `warWeariness` | cities | War-weariness decay |
| 20 | `diplomacy` | diplomacy | Attitude-modifier decay and expiry, grievance decay, expiry of peace treaties, friendships, pacts, alliance notices, deals, promises and untrustworthy flags; denunciation expiry; expired cooldown keys (DIP-025); alliance points and levels; alliance eurekas (DIP-570, drawn from the `general` stream); troops-on-border counters; `TroopsMassing` warnings from AI war plans (`state.ai[civ].plannedWar`, ARCH-550); attitude history; `relocateIllegalUnits` for every civilisation that lost passage in this step (DIP-900 (13), UNIT-200); order per DIP-900 |
| 21 | `eras` | eras | World-era countdown and transition; on a transition: ages for every major, dedication choices, era-score reset and carry-over |
| 22 | `victory` | victory | Elimination and domination checks (being the last living major is not a victory, VIC-455); victory warnings (ruling A16) |
| 23 | `history` | victory | Appends the `TurnRecord` (stats per civilisation and ownership delta); also runs after a victory |
| 24 | `log` | turn | Removes log entries older than `LOG_KEEP_TURNS` turns |
| 25 | `advance` | turn | `turn += 1`, `phase = 'player'` (`'ai'` in a spectator game), `activeCiv` = the lowest living CivId (ARCH-500); emits `TurnStarted` and `CivTurnStarted` (VIC-270) |
| — | autosave | host | After `applyCommand` returns with a new turn started, the controller writes an autosave when VIC-910's `autosaveInterval` test passes, keeping `autosaveKeep` autosaves (ARCH-670); none in a spectator game |

When a victory is recorded during step `s` (for example the third space component completing in step 6), the engine finishes the current reaction chain, does not run the rest of step `s`, records `victory.resume = { phase: 'player', activeCiv: 0, nextStep: s + 1 }` (`'ai'` in a spectator game; VIC-610), runs step 23 (`history`) and stops; `advance` does not run. `ContinueAfterVictory` later resumes the round through `runRoundSteps` (ARCH-560). Every step is followed by the settle pass (ARCH-445).

**Table 3.11b: end-turn blockers**, in display order (ARCH-510)

| Kind | Owner | Hard | Applies when |
|---|---|---|---|
| `captureChoice` | cities | yes | a city of the civilisation has a pending `captureChoice` |
| `villageReward` | world | yes | `world.villageOffers[civ]` is not null |
| `freeCityOffer` | loyalty | yes | a Free City's join offer to the civilisation is pending |
| `dedication` | eras | yes | `eras.civs[civ].dedicationChoice > 0` |
| `chooseResearch` | tech | no | a major civilisation's research queue is empty and a tech or Future Tech can be researched |
| `chooseProduction` | cities | no | a city of a major or city-state has an empty queue |
| `pantheon` | religion | no | the civilisation has no pantheon, can afford one and one is available |
| `foundReligion` | religion | no | the civilisation is in `ReligionSlice.foundable` and has at least one Holy City candidate (REL-300, REL-360) |
| `proposal` | diplomacy | no | a proposal to the civilisation is pending (human only) |
| `unitsNeedOrders` | turn | no | human only (VIC-290): a non-Trader unit with `moves > 0`, `order` null and `movementLocked` false; a Trader only under TRADE-170; a unit with any standing order never counts (TILE-690, UNIT-990) |

AI-controlled civilisations resolve every blocker that applies to them before their `EndTurn` and end with `force: false`.

### 3.12 RNG streams

**Table 3.12: random streams** (ARCH-600, ARCH-610)

| Stream | Stored | Seed key | Used by |
|---|---|---|---|
| `combat` | yes | `seed + '\|combat'` | UNIT: damage rolls, one draw per damage application (ruling B9) |
| `barbarians` | yes | `seed + '\|barbarians'` | WORLD: camp sites, spawn timing (`10 + rand(0..2)`), unit choice |
| `cityStates` | yes | `seed + '\|cityStates'` | CS: quest choice |
| `greatPeople` | yes | `seed + '\|greatPeople'` | GP: same-turn ties (GP-370) and activation random eurekas (GP-770, drawn by the tech system's grant reaction) |
| `general` | yes | `seed + '\|general'` | Any other in-game draw a design document names, each listed in that document |
| map | keyed | `rngFor(seed, 'map', stage, attempt)` | MAP: every generation stage and re-roll |
| setup | keyed | `rngFor(seed, 'setup', 'maptype' \| 'civs' \| 'citystates')` | `createGame`: random map type and civilisation slots (VIC-030), city-state selection (CS-060) |
| village | keyed | `rngFor(seed, 'village', tile)`; `rngFor(seed, 'village', tile, 'eureka')` | WORLD: village reward options (reloading cannot re-roll); the village eureka draw (WORLD-550, TECH-460) |
| ai | keyed | `rngFor(seed, 'ai', turn, civ)` | AI tie-breaks and jitter (ARCH-540) |
| sim | keyed | `rngFor(seed, 'sim', gameIndex)` | `tools/sim.ts`: civilisations and seat order (outside the game state) |

### 3.13 Render layers

**Table 3.13: PixiJS layers, bottom to top** (ARCH-790 to ARCH-810)

| # | Layer | Chunked | Content | Redrawn when |
|---|---|---|---|---|
| 1 | `terrain` | yes | base hex sprites, feature props, rivers (ART-270), roads (ART-260), improvements, district plates and props, wonder props, city-centre buildings; one container per tile row, draw order per ART-130 | a `TileChanged`, `DistrictCompleted`, `WonderCompleted` or `DistrictCaptured` event for a tile of the chunk is played, or an ART-240 event for a city of the chunk (`CityGrew`, `CityStarved`, `ItemProduced` of `unit.settler`, `CitySacked`, `CityFounded`, `CityTransferred`, `CapitalMoved`, `CivEraEntered`, `WorldEraStarted`, `BuildingCompleted` of a wall, `TechResearched` of `tech.steel`) |
| 2 | `ground` | yes | territory borders (owner-colour inset lines, dashed with open borders, emblem pattern in colour-blind modes) as static `Graphics` | ownership or open-border change in the chunk |
| 3 | `markers` | yes | resource badges, district and wonder medallions, camp and village flags, natural-wonder medallions, pillage marks | as `terrain` |
| 4 | `overlay` | no | lens tints, yield icons, grid, adjacency numbers, movement range, path with turn numbers, attack targets, work radius, placement validity, loyalty and religion arrows | `mapMode`, selection, hover or lens change |
| 5 | `units` | no (culled per token) | unit badges (glyph, civ colours, HP bar, promotion pips, order icon), civilian offset, selection ring, at display-state positions | every frame while animating; otherwise on display-state change |
| 6 | `fog` | yes | unexplored tiles black; explored, not visible tiles dimmed 50 % with `seen` contents drawn underneath | `VisibilityChanged` |
| 7 | `effects` | no | damage numbers, combat lunge, selection pulse, founding burst | per frame while active |
| 8 | banners (DOM) | no | city banners as Preact components over the canvas (name, population, growth, production, loyalty below 100, religion, HP) | city data change; camera move (transform only) |

Below `STRATEGIC_ZOOM` the strategic view replaces layers 1, 2, 3 and 6 (ARCH-810).

### 3.14 Input routing

**Table 3.14: input handlers in priority order** (ARCH-870)

| Priority | Handler | Consumes |
|---|---|---|
| 1 | Focused text field | every key except Esc |
| 2 | Top modal | Esc (cancel, if the modal allows it), Enter (confirm), Tab (focus); pointer events outside the modal are swallowed |
| 3 | Open screen | the screen's own keys; Esc closes the screen |
| 4 | Map mode (targeting, placement, purchase, pin, swap, cursor; lenses are not map modes and consume no pointer events) | left click applies the mode; right click or Esc cancels it |
| 5 | Global hotkeys | keymap actions (rebindable) |
| 6 | Map default | left click selects (military unit first, a second click the civilian; a city tile with no unit selects the city); right click moves or attacks with the selected unit; hover shows the tile tooltip after `TOOLTIP_DELAY_MS`; drag pans; wheel zooms |

Pointer events over DOM panels never reach the map handlers.

### 3.15 Debug API

**Table 3.15: `window.__game`** (`src/client/debug/gameApi.ts`; ARCH-880)

| Member | Type | Purpose |
|---|---|---|
| `ready` | `boolean` | true once the ruleset is loaded, the worker is ready and the first frame is drawn |
| `version` | `number` | current `gameVersion` |
| `getState()` | `() => GameState` | deep copy of the authoritative state |
| `getEvents(sinceSeq)` | `(n: number) => GameEvent[]` | events since a sequence number (the controller keeps the last `EVENT_BUFFER`) |
| `dispatch(cmd)` | `(c: Command) => ApplyResult` | applies a command through the controller |
| `validate(cmd)` | `(c: Command) => Validation` | |
| `legal(civ)` | `(civ: CivId) => Command[]` | `legalCommands` |
| `hash()` | `() => string` | `hashState` |
| `newGame(setup)` | `(s: Partial<GameSetupInput>) => Promise<void>` | starts a game; missing fields take setup defaults (victory-flow.md table 3.1) |
| `loadFixture(name)` | `(name: string) => Promise<void>` | loads `tests/fixtures/states/<name>.json` (development and e2e builds only, ARCH-880) |
| `save(name)`, `load(id)`, `listSaves()` | promises | persistence through the controller |
| `endTurn(n)` | `(n: number) => Promise<void>` | ends `n` human turns with `force: true`, waiting for each AI phase |
| `autoplay(n)` | `(n: number) => Promise<void>` | plays `n` rounds with the human also AI-controlled |
| `getAI()` | `() => AIDebugInfo[]` | copies the last accepted batch's diagnostics for each planned civilization |
| `revealMap()` | `() => void` | dispatches `Debug { revealMap }` |
| `setCamera(col, row, zoom)` | `(c: number, r: number, z: number) => void` | |
| `hexToScreen(tile)` | `(t: TileIndex) => { x: number; y: number }` | CSS pixel centre of a tile's top face |
| `screenToHex(x, y)` | `(x: number, y: number) => TileIndex \| null` | |
| `openScreen(id, params)`, `closeAll()` | | screen control |
| `select(selection)` | | sets the selection signal |
| `setSetting(key, value)` | | changes a setting for the session |
| `waitIdle()` | `() => Promise<void>` | resolves when no AI plan is running and the animation queue is empty |
| `exportCommandLog()` | `() => string` | JSON of the session command log (ARCH-720) |
| `errors` | `string[]` | console errors, uncaught exceptions, divergences |
| `perf` | `{ frames: number[]; aiPhaseMs: number[]; roundMs: number[]; sprites: number; reset(): void }` | the last `PERF_FRAME_SAMPLES` frame times, recent AI-phase and round timings, sprites drawn last frame; `reset()` empties `frames`, `aiPhaseMs` and `roundMs` (TEST-820) |
| `mapLog` | `MapGenLog \| null` | MAP-130's generation log of the current game (null after a load or a fixture) |

### 3.16 Performance budgets

**Table 3.16: budgets** (ARCH-890). "Reference desktop": a 4-core 2020-era CPU with integrated graphics, Chrome stable, 1920 x 1080. "CI runner": GitHub Actions `ubuntu-latest` standard runner.

| Item | Budget | Measured by | Gate |
|---|---|---|---|
| AI planning, one major civilisation | p95 <= 150 ms, max <= 400 ms | `sim` (Node, CI runner) | PR (`sim:smoke`, Medium); nightly (Large) |
| AI planning, one city-state | p95 <= 15 ms | `sim` | nightly |
| AI planning, barbarians plus Free Cities | p95 <= 40 ms | `sim` | nightly |
| `processRound` | p95 <= 60 ms | `sim`, `bench` | nightly |
| Whole AI phase in Node (planning, application, `processRound`), Large, 4 civilisations | p95 <= 1,000 ms | `sim` | nightly |
| Whole AI phase in the browser, excluding animation | p95 <= 2,000 ms (ruling B12) | Playwright performance spec, late-game Large fixture, CI runner | nightly |
| `applyCommand` for one human move, including visibility | p95 <= 4 ms | `bench` | nightly |
| `validateCommand` | p95 <= 0.5 ms | `bench` | nightly |
| Structured clone of a late-game Large state | <= 20 ms | `bench` | nightly |
| Frame time, panning a revealed Large map at zoom 0.6, 1920 x 1080 | p95 <= 16.7 ms (reference desktop); p95 <= 33 ms (CI, SwiftShader) | Playwright performance spec; release check | nightly (33 ms); release (16.7 ms) |
| Sprites drawn at zoom 0.6, 1920 x 1080 | <= 2,400 | `__game.perf.sprites` | nightly |
| Map generation, Large | p99 <= 1.5 s over 100 seeds | `bench` | nightly |
| Save (serialise and gzip) / load (gunzip, parse, migrate, invariants) | <= 150 ms / <= 300 ms | `bench` | nightly |
| Save size, late-game Large | <= 1 MB compressed | `bench` | nightly |
| Start-up to `__game.ready` | <= 3 s (reference desktop); <= 8 s (CI) | Playwright smoke | PR (8 s) |
| Initial JavaScript, gzip | <= 450 KB | `build` size report | PR |
| JavaScript heap after 200 rounds (Chromium) | <= 300 MB | Playwright performance spec | nightly |
| GPU texture memory | <= 96 MB | art build report (atlas pages x mip factor) | release |

### 3.17 CI jobs

**Table 3.17: CI** (`.github/workflows/ci.yml` on `pull_request`, `push` to `main` and `merge_group`; `nightly.yml` on schedule at 03:00 UTC and `weekly.yml` on Sundays at 05:00 UTC, both on `main` (TEST-900); Node 26 except weekly-node24, `npm ci` cached). Each failing job prints at most 20 lines, each failure as `ERROR <test id>: <reason>`, with the full log as an artifact.

| Job | Runs | Gate | Time |
|---|---|---|---|
| guard | `npm run guard` | required | < 1 min |
| static | `gen:check`, `typecheck`, `lint`, `format:check`, `data:check`, `content:check` | required | ~2 min |
| unit | `test:unit`, `test:property`, `test:acceptance`, `coverage` (>= `COVERAGE_RULES_MIN` lines on `src/rules`) | required | ~3 min |
| determinism | `test:determinism` | required | ~1 min |
| golden | `test:golden` | required | ~2 min |
| sim-smoke | `sim:smoke`: 0 exceptions, 0 invariant failures, every game won by turn 350, budget rows of Table 3.16 marked PR | required | < 3 min |
| e2e | Playwright Docker image 1.65.1: smoke flow, screenshots; uploads screenshots and traces | required | ~4 min |
| build | `build` with size gate, `licence:check`, `art:check` | required | ~2 min |
| nightly and weekly jobs | the jobs of testing-balance.md table 3.11: nightly `nightly-sim` (`sim:nightly` in `SIM_NIGHTLY_SHARDS` shards, then `--merge`; gates in TEST, from ruling A17), `nightly-property`, `mapgen-batch`, `nightly-perf` (`bench`, the Playwright performance spec, every nightly row of Table 3.16), `nightly-screens` (every screenshot including the pseudo-locale), `nightly-coverage`; weekly `weekly-difficulty`, `weekly-landing` (once the naval tier-2 package has merged) and `weekly-node24` | opens or updates an issue on failure (TEST-540); `nightly-coverage` reports only | ~45 min (nightly, jobs in parallel) |

---

## 4. Constants

These are engineering constants: they shape code, presentation and process, not game balance, so they live in code (`src/rules/engine/constants.ts`, `src/host/constants.ts`, `src/client/state/constants.ts`, `vitest.config.ts`) rather than in `data/rules` (ARCH-730). Game constants belong to the design documents.

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `CURRENT_SCHEMA_VERSION` | 1 | integer | +1 per contract change to `GameState` | ARCH-690 |
| `LOG_KEEP_TURNS` | 20 | turns | 10 to 30 | `tech-arch.md` 3.3; `_check-completeness.md` G8 |
| `AUTOSAVE_SLOTS` | 10 | saves (default of the `autosaveKeep` setting, counted across all games, VIC-910) | 3 to 20 | `tech-arch.md` 3.8 (Civ VI keeps 10) |
| `MAX_QUEUE_ITEMS` | 5 | items | 5 to 8 | `tech-arch.md` 3.11 |
| `REACTION_DEPTH_MAX` | 8 | generations | 4 to 16 | design |
| `RNG_WARMUP` | 15 | draws | fixed (a change alters every golden) | bryc PRNG survey |
| `CHUNK_SIZE` | 8 | tiles per side | 8 to 16 | `engine-art.md` 3.7 |
| `CHUNK_REBUILDS_PER_FRAME` | 2 | chunks | 1 to 4 | design |
| `DEFAULT_ZOOM` | 0.6 | scale | 0.5 to 0.8 | `engine-art.md` 3.3 |
| `ZOOM_MIN` | 0.12 | scale | 0.08 to 0.2 | fits a Large map (60 x 184 world px) in 1,280 px |
| `ZOOM_MAX` | 1.0 | scale | 1.0 to 1.5 | `engine-art.md` 3.3 |
| `STRATEGIC_ZOOM` | 0.3 | scale | 0.25 to 0.4 | `engine-art.md` 3.3 |
| `ANIM_MS_PER_TILE` | 120 | ms | 80 to 200 | `tech-arch.md` 3.7 |
| `AI_ANIM_SPEED` | 2 | x normal speed | 1 to 4 | `tech-arch.md` 3.7 |
| `AI_COMBAT_SOUNDS_PER_SECOND` | 3 | sounds per second | 1 to 5 | `engine-art.md` 3.9 |
| `TOOLTIP_DELAY_MS` | 300 | ms (default; a setting from 0 to 1,000) | 0 to 1,000 | `_check-completeness.md` G10 |
| `EVENT_BUFFER` | 2,000 | events kept by the controller for `getEvents` | 500 to 5,000 | design |
| `UNDO_DEPTH` | 1 | moves | 1 | `tech-arch.md` 3.7 |
| `PERF_FRAME_SAMPLES` | 600 | frame times kept in `__game.perf` | 300 to 1,200 | design (10 s at 60 fps) |
| `COVERAGE_RULES_MIN` | 85 | % lines of `src/rules` | 80 to 95 | `agent-workflow.md` 3.7 |
| `FC_SEED` | 20261130 | fast-check seed | fixed | design |
| `MAX_CHANGED_LINES` | 600 | lines per PR (guard) | fixed by D7 | ruling D7 |
| `CHECK_FAST_SECONDS` | 90 | s | 60 to 120 | `agent-workflow.md` 3.4 |
| `SAVE_DB_NAME` | `game4x` | IndexedDB name | fixed (a rename loses saves) | design |
| `SETTINGS_KEY` | `game4x.settings.v1` | localStorage key | new suffix per incompatible settings change | design |
| `CITY_NAME_MAX` | 24 | UTF-16 code units after trimming | 16 to 32 | design |

---

## 5. Edge cases

| Situation | Outcome |
|---|---|
| The AI worker cannot be created, or posts an error | The controller logs it to `__game.errors`, switches to `SyncAIHost` for the session and re-plans from `meta.activeCiv` (ARCH-530). The player sees a slower AI phase, nothing else |
| A worker command fails main-thread validation, or a batch hash differs | Divergence error (fails every test; shown in development); in-flight worker results are discarded and the plan restarts from the authoritative state (ARCH-530) |
| The player loads a save or starts a new game during the AI phase (debug API only) | The controller sends `cancel` with the request ID; batches carrying an old request ID are dropped; the animation queue is cleared |
| The human places or clears a planning pin during the AI phase | The controller queues the `SetPin` (every other human command is refused with `ERR_TURN_AI_IN_PROGRESS`) and applies it as soon as the batch that ends the AI phase has been applied, so the worker's copy and the authoritative state stay equal (ARCH-520); the pin appears then. A queued pin that no longer validates (the game ended) is dropped |
| The browser tab is hidden during the AI phase | The worker keeps planning; the animation queue plays instantly while `document.hidden` is true; the turn summary still lists the events |
| IndexedDB is unavailable (private window, blocked storage) | `MemorySaveStore` is used; a persistent banner says saves will not survive a reload and highlights "Export save" |
| IndexedDB quota exceeded on write | The write fails without changing other records; a toast offers "Export save" and "Delete old saves"; play continues. An autosave failure never blocks play |
| localStorage throws or is empty | Settings fall back to defaults; writes are skipped silently (ARCH-670) |
| WebGL is unavailable | PixiJS falls back to the Canvas renderer (`preference: ['webgl', 'canvas']`); if both fail, the boot screen shows "This browser cannot draw the map" with the error text |
| A save comes from a newer schema version | Refused with `ERR_SAVE_NEWER`; nothing is changed |
| A save's ruleset hash differs from the build's | Loads; the load dialog notes "made with ruleset `<version>`; numbers may have changed" |
| A save names a content ID the ruleset lacks | Refused with `ERR_SAVE_UNKNOWN_CONTENT` and the ID, unless a migration renames it (ARCH-690) |
| A command references an entity that no longer exists, or another civilisation's entity | `validateCommand` returns `ERR_ENGINE_NO_ENTITY` or `ERR_ENGINE_NOT_OWNER`; no exception, state unchanged |
| A command arrives for a civilisation that is not active | `ERR_ENGINE_NOT_YOUR_TURN`, unless the command is out-of-turn in Table 3.9 |
| Two cities complete the same wonder in one round | Civ-ID order, then city-ID order: the first gets it; the others get `WonderLost` and the DIST refund (step 6) |
| Capturing a city both eliminates its owner and completes domination | Reactions in system order: `victory` emits `CivEliminated`, then `VictoryAchieved`; the game ends with the victory |
| The human is eliminated during the AI phase | `GameEnded` with `humanResult: 'eliminated'`; no further civilisation acts; only `Debug` is accepted afterwards (ARCH-560) |
| A victory is recorded outside `processRound` | `phase = 'ended'` at once; `victory.resume` keeps the current `phase` and `activeCiv` with `nextStep = null`; the engine runs the `history` step once right after the command; no other step or civilisation runs |
| A victory is recorded inside `processRound` and the human keeps playing | `ContinueAfterVictory` restores `phase` and `activeCiv` and calls `runRoundSteps(state, ctx, nextStep)`: step 2 is rerun into a fresh `RoundScratch`, the step-4 science shortfall is not taken again, steps `nextStep` to 25 run, step 23 updates the round's record and step 25 starts the next turn (ARCH-560, VIC-720) |
| A spectator game's CivId 0 is eliminated | Step 25 makes the lowest living CivId active (ARCH-500); the AI host keeps playing until `phase = 'ended'` or the tool's turn limit |
| A capture expels units and the expulsion reveals a new civilisation | The settle pass moves the units (step 1), reruns the citizen manager (step 2), refreshes visibility (step 3) and then meets the civilisation (step 4, `CivsMet`) within the same command (ARCH-445, ARCH-T17) |
| Every rival major is eliminated | No victory of its own: domination if VIC-440 holds, otherwise play continues toward an enabled science or culture victory (victory-flow.md VIC-455; decision 3 lists exactly three victories) |
| A reaction chain exceeds `REACTION_DEPTH_MAX` generations, or the settle pass still emits events after `REACTION_DEPTH_MAX` passes (ARCH-445) | Engine error: thrown in development, tests and simulations; in production the chain or pass stops, the error goes to `__game.errors`, and the state keeps what was applied |
| An intermediate integer would exceed 2^53 | `fixed.ts` asserts when invariants are on; rules must keep values in range (gold and costs stay below 10^9 tenths) |
| An AI score is NaN or infinite | Development assertion in `ai/`; AI comparisons treat it as the lowest score so sorting stays deterministic |
| AI forward simulation (siege prediction) | Runs on a `structuredClone` of the planning copy with a scratch context; it never touches the planning copy or the stored RNG streams |
| Map generation fails every retry | MAP keeps the best attempt and logs it (`mapgen.md` 3.10); the game starts |
| Two browser tabs run the game | Autosave record IDs hold the `gameId` and a per-page-load tab session (victory-flow.md table 3.14), so two tabs never overwrite each other's autosaves, and `autosaveKeep` counts across both; the newest write wins for named saves with the same ID; no locking |
| A player renames a city to an empty or over-long string | `ERR_CITY_NAME_INVALID` when the trimmed name is empty or longer than `CITY_NAME_MAX` (CITY-920); any characters are allowed and rendered as text, never as HTML |
| A golden hash changes because of an intended rules change | The work package declares it, runs `golden:update` and explains the new numbers in the PR; the guard requires the `test-change-approved` label (ARCH-200) |
| A city-state loses its only city | Its civilisation is marked not alive (it takes no turns) but keeps its `CityStateRecord` with `city: null`; liberation (`ResolveCapture` with `liberate`) sets it alive again with the liberator as suzerain. Majors are never revived (`_check-completeness.md` G2) |
| A system's round step has no implementation yet (early milestones) | `gen` generates a no-op and lists it; simulations still run (ARCH-430) |

---

## 6. Interactions

Every design document depends on the contracts here; this table lists what each must supply or may rely on.

| Document | Relies on ARCH | Must supply to ARCH contracts |
|---|---|---|
| content-registry.md (REG) | ARCH-240 content-ID types, ARCH-780 i18n key derivation; its CI checks run as `content:check` (REG-400 and REG-420, ARCH-745) and in `data:check` (REG-410, `buildRuleset`'s reference check, ARCH-750) | Nothing further: REG-040 fixes every prefix (Table 3.5 has one template-literal type per prefix) and names the data files of Table 3.7, including `unit-classes.json`, `abilities.json` and `factions.json` |
| technology.md (TECH) | `tech` system and slice, reactions for eureka triggers (ARCH-440), `chooseResearch` blocker, round step 7 | Trigger list as event reactions and `stats` keys; Future Tech rules |
| map.md (MAP) | `mapgen` and `visibility` systems, keyed `map` stream, `seen`/`explored` model (ARCH-320), `Tile` fields | Generation stages, visibility rules, map sizes and types data |
| tiles-improvements.md (TILE) | `tiles` system, builder commands, `Q4` movement, `resourcesOf` | Tile yields, improvement data, chopping amounts, road rules |
| cities.md (CITY) | `cities` system, round steps 2, 4, 5, 6, 9, 19, `QueueItem`, `transferCity` and `removeCity`, `captureChoice` blocker | Yield, growth, production, gold, border, war-weariness, capture, raze and liberate rules |
| districts-buildings-wonders.md (DIST) | `districts` and `wonders` systems, sites with locked cost, `Pillage`, wonder race order in step 6 | District, building, wonder and project data and rules |
| units-combat.md (UNIT) | `movement`, `units`, `combat` systems, `COMBAT_BASE_X100`, `combat` stream, stacking invariant, round steps 17 and 18 | Damage computation from the table, modifiers as effects, unit and promotion data |
| eras-ages.md (ERA) | `eras` system, `MomentEarned` via reactions, `dedication` blocker, round step 21, providers for age effects | Moment table, thresholds, dedications |
| culture-policies.md (POL) | `culture` system, `POW15_X1000`, round step 8 | Trees, costs, great-work slots, culture-victory counter |
| religion.md (REL) | `religion` system, integer pressure, round steps 10 and 11, `pantheon` and `foundReligion` blockers | Beliefs data, pressure algorithm, faith purchases as conditions |
| great-people.md (GP) | `greatpeople` system, great-person units, `greatPeople` stream, `EffectGranted` | Roster data, costs, activation effects |
| loyalty.md (LOY) | `loyalty` system, Free Cities civilisation, `freeCityOffer` blocker, effect providers for yield and growth penalties | Pressure formula and thresholds |
| trade.md (TRADE) | `trade` system, route yields as effect provider, shuttle in step 14, `UnitMoved` reactions for plunder | Route rules and yields |
| city-states.md (CS) | `citystates` system, `cityStates` stream, acceptance rules for city-state peace (ARCH-410), step 15 | Types, bonuses as effects, quests |
| diplomacy.md (DIP) | `diplomacy` system, `Propose`/`RespondProposal`, acceptance rules reading AI memory (ARCH-410, ARCH-550), steps 3 and 20 | Modifiers, grievances, valuation, war score, peace tiers |
| world.md (WORLD) | `world` system, barbarian civilisation, `barbarians` and `village` streams, `villageReward` blocker, step 16 | Camp, spawn, village and natural-wonder rules |
| civilizations.md (CIV) | `abilities` system for `special` effects, civs and leaders data, palette | Abilities as effects or special handlers, colours, city-name lists |
| victory-flow.md (VIC) | `victory` and `turn` systems, ARCH-500 to ARCH-570, `GameSetup`, saves (ARCH-660 to ARCH-700), `history` | Victory rules, warnings, score, setup options, difficulty data, end screens |
| ai.md (AI) | `src/ai` modules, `planCivTurn`, `AIView`, `AIMemory` and `SetAIMemory`, `ai` stream, work-bounded loops, budgets (Table 3.16) | Decision logic and its node caps; the memory keys it uses |
| ui-ux.md (UI) | `client/ui`, screen registry, `Num`, `ActionButton`, events for notifications, input routing (Table 3.14), `window.__game` | Screens, notification kinds, keymap, settings |
| art-audio.md (ART) | render layers (Table 3.13), layout from `art/manifest.json`, event consumers marked A and S | Layout numbers, sprite mapping, event-to-sound table, music |
| testing-balance.md (TEST) | Vitest projects, `makeState`, `testRuleset`, goldens, `sim` options, Playwright setup (ARCH-930 to ARCH-990) | Fixtures, scenarios, simulation gates and calibration procedure |

---

## 7. Player-facing information

- **Every number has a tooltip.** All displayed numbers come from `Breakdown`s through `<Num>` (ARCH-250, ARCH-860); the tooltip lists each part with its label and, for percentages, the summed percentage and the floored amount. Fractional yields and adjacency show one decimal ("9.3"); other numbers are whole.
- **Every disabled action says why.** `ActionButton` shows the `validateCommand` reason as its tooltip ("Not enough gold: 120 needed", `ERR_CITY_NOT_ENOUGH_GOLD`; a rejected city name shows `ERR_CITY_NAME_INVALID`), and the hotkey in its label.
- **AI phase indicator.** The end-turn button reads "AI turns..." with a progress count (civilisations done / to go) during the AI phase; command buttons are disabled with `ERR_TURN_AI_IN_PROGRESS`; Esc or Space skips the remaining playback.
- **Turn summary.** At the start of each turn, "Since your last turn" lists AI-phase events the human saw, grouped by kind, with jump-to (ARCH-850).
- **Blockers.** The end-turn button names the first blocker and jumps to it (Table 3.11b).
- **Seed.** The setup screen and the game menu show the seed with a copy button (ARCH-620).
- **Saves.** The save screen shows storage usage and an export button; warnings for unavailable storage and quota (section 5); the load dialog shows the save's turn, civilisation, difficulty, map and ruleset version and warns on a ruleset difference.
- **Errors.** A ruleset error shows a full-page list of problems (development builds); a crash in the UI shows "Something went wrong" with "Export save" and "Copy error" buttons, never a blank screen.
- **Debug overlays** (`?debug=1` only): coordinates, AI posture and target, settle-site scores, danger map, frame-time graph.

The screens themselves are specified in `ui-ux.md`.

---

## 8. AI hooks

- **Entry point.** `planCivTurn(state: GameState, civ: CivId, ctx: RulesContext, rng: RngState): Command[]` in `src/ai/plan.ts`. It mutates the planning copy only through `applyCommand` (ARCH-520) and returns the commands it applied in order. Unless a command ends the game first, it ends with `SetAIMemory` and `EndTurn { force: false }` after resolving every blocker that applies to the civilisation (Table 3.11b). It dispatches to the major-civilisation, city-state, Free City or barbarian planner by `Civ.kind`.
- **Human automation.** `planAutomation(state: GameState, civ: CivId, ctx: RulesContext, rng: RngState): Command[]` in `src/ai/plan.ts` returns the commands for the human's units with `explore` or `automate` orders; the controller applies them when the human ends the turn (ARCH-510). It uses the same scout, builder and trader logic as the AI and the same view.
- **View.** `ai/view.ts` is the only way AI code reads the state (ARCH-540): explored tiles, `seen` memory, visible units and cities, public facts and own data. Fog fairness is tested (ARCH-650).
- **Memory.** Everything the AI remembers between turns is in `state.ai[civ]` (Table 3.6) and written by `SetAIMemory`; ai.md documents every key used in `timers` and `numbers`.
- **Acceptance rules.** How an AI answers proposals during another civilisation's turn is a rule in DIP and CS (ARCH-410) reading `motivation` and `plannedWar` from AI memory; ai.md specifies how the AI keeps those two fields current.
- **Determinism and budgets.** Work-bounded loops, keyed `ai` randomness, no clocks (ARCH-540); planning budgets in Table 3.16; `tools/sim.ts` reports per-civilisation timings.
- **Shared numbers.** The AI uses the same selectors and `Breakdown`s as the UI (ARCH-250), `predict` from `combat` for expected damage, and `AI_POWER_X100` for strength (ARCH-590).
- **Debug.** `ai/debug.ts` produces overlay data (posture, target, operation, site scores, danger map) returned with each worker batch when `debug` is on.

---

## 9. Test scenarios

**T1 (ARCH-250, ARCH-470) Percentage parts are floored and sum exactly.** Given a city food `Breakdown` with parts `base` worked tiles 60 and `add` Granary 10, and a Happy amenity level giving +10 %, when the yields selector builds the `Breakdown`, then it has a `pct` part with `pct: 10` and `value: 7` (`pctOf(70, 10)`), `total` 77, and `<Num>` renders "7.7". With base 75 instead, the `pct` part is 8 and the total 93 ("9.3").

**T2 (ARCH-350, ARCH-360) An invalid command changes nothing.** Given a two-civilisation fixture where unit 7 belongs to civilisation 1 and it is civilisation 0's turn, when civilisation 0 applies `MoveUnit { unit: 7, path: [<adjacent tile>] }`, then the result has `ok: false` and `reason: 'ERR_ENGINE_NOT_OWNER'`, and `hashState` is identical before and after.

**T3 (ARCH-640) Same seed, same game; save and load are invisible.** Given setup seed `"arch-t3"`, Small, Continents, a spectator setup of 2 AI-controlled majors (VIC-105), when 60 rounds are played twice with `SyncAIHost`, then the 60 per-round hashes are identical. When a third run encodes and decodes the save after round 30 (`encodeSave`, `decodeSave`, `migrateSave`) and continues to round 60, its hashes for rounds 31 to 60 equal the first run's.

**T4 (ARCH-610) Streams are independent.** Given a state S and its clone S', when one draw is taken from S's `barbarians` stream and then one combat damage roll is drawn in both, then the two combat rolls are equal and `S.meta.rng.combat` equals `S'.meta.rng.combat`.

**T5 (ARCH-590) Table anchors.** `COMBAT_BASE_X100` at `d` = 0, +10, -10, +17, +30, -100, +100 holds 3000, 4475, 2011, 5922, 9960, 55, 163794; `AI_POWER_X100` at `cs` = 0, 20, 50, 100 holds 100, 495, 5460, 298096; `POW15_X1000` at `n` = 2, 4, 9 holds 2828, 8000, 27000.

**T6 (ARCH-110) Import and determinism bans fail lint.** Given `src/rules/cities/yields.ts` importing `#client/ui/i18n/t.ts`, `npm run lint` fails with `ERROR src/rules/cities/yields.ts: rules may not import client/ui`. Given `src/rules/districts/adjacency.ts` importing a value from `#rules/cities/growth.ts`, it fails with `ERROR src/rules/districts/adjacency.ts: rules/districts (90) may not import rules/cities (110)`. Given `Math.sqrt(2)` in `src/ai/maps/danger.ts`, ESLint reports `no-restricted-properties`.

**T7 (ARCH-390) `seenBy` follows visibility.** Given the human (civilisation 0) and AI civilisation 1, and a civilisation-1 unit whose whole path is outside civilisation 0's visible set at the start and the end of the command, when civilisation 1 applies the move, then the `UnitMoved` event has `seenBy: [1]` and the next turn summary does not list it. When the path's last tile is visible to civilisation 0, `seenBy` is `[0, 1]`.

**T8 (ARCH-510, Table 3.11b) Soft and hard blockers.** Given the human with an empty research queue and no other blocker, `EndTurn { force: false }` returns `{ ok: false, reason: 'ERR_TURN_BLOCKED', params: { kind: 'chooseResearch' } }` and `EndTurn { force: true }` succeeds. Given instead a pending `captureChoice`, `EndTurn { force: true }` returns `ERR_TURN_BLOCKED` with `kind: 'captureChoice'`.

**T9 (ARCH-570) Yields are taken once per round.** Given a city with science `Breakdown` total 20 (2 science) and a Library (+2 science) in production with 690 of 700 production stored and 15 production per turn, when `processRound` runs, then step 6 completes the Library and step 7 adds 20 to research, not 40; in the following round step 7 adds 40.

**T10 (ARCH-560) Victory in the AI phase stops the round.** Given three majors where AI civilisation 1 holds its own and civilisation 2's original capitals, and the human's original capital is at 0 HP next to a civilisation-1 Swordsman, when civilisation 1's batch applies `MeleeAttack` and captures it, then `VictoryAchieved { civ: 1, type: 'domination' }` is emitted, `meta.phase` is `'ended'`, no command of a later civilisation is applied, `processRound` does not run, `victory.resume` is `{ phase: 'ai', activeCiv: 1, nextStep: null }` (recorded outside `processRound`), and `history.turns` gains one record for the current turn.

**T11 (ARCH-630) Canonical hashing.** Two states that differ only in the insertion order of object keys have equal `hashState`; changing one unit's `hp` by 1 changes it.

**T12 (ARCH-520, ARCH-640) Worker equals in-process.** Given seed 42, Small, 2 majors, when the browser test calls `__game.endTurn(10)` (`WorkerAIHost`), then `__game.hash()` equals the hash that `npm run replay` produces from the exported command log with `SyncAIHost` in Node.

**T13 (ARCH-710) Undo only for harmless moves.** Given a human Warrior that moves one tile without revealing a tile, `undo()` restores a state whose hash equals the hash before the move. Given a move that emits `TilesRevealed`, `canUndo` is false.

**T14 (ARCH-740, ARCH-750) Ruleset conversion.** Given `units.json` with `unit.warrior` cost 30 and movement 2, `buildRuleset` yields `cost: 300` and `moves: 8`. A cost of 30.05 makes `data:check` print `ERROR data/rules/units.json /unit.warrior/cost: must be multiple of 0.1`. A unit whose `tech` names a missing tech makes `buildRuleset` throw `RulesetError` naming both IDs.

**T15 (ARCH-690) Old saves load.** Given `tests/fixtures/saves/v1.civsave` and a build with `CURRENT_SCHEMA_VERSION` 2 and migration `0001`, loading applies the migration, passes `checkInvariants` and plays 5 rounds without an error.

**T16 (ARCH-410) Proposals to an AI resolve inside the command.** Given the human proposing `{ kind: 'deal', give: [{ kind: 'gold', amount: 500 }], take: [] }` (a gift) to AI civilisation 1, when applied, then the events contain `ProposalAnswered { accepted: true }` and `DealConcluded`, no `Proposal` record remains, and nothing from `src/ai` is involved (the test file imports only `#rules/api.ts` and test support).

**T17 (ARCH-445, CITY-145, UNIT-200, MAP-970, DIP-030) The settle pass runs expulsion, citizen manager, visibility and contact in that order.** Given four majors where civilisation 0 is at war with civilisation 1; civilisation 2 has met 0 and 1, is at peace with 0 without open borders from it and holds open borders from 1, and has not met civilisation 3; civilisation 2's Scout stands on tile `s` in the territory of civilisation 1's city X, no tile owned by civilisation 3 is visible to civilisation 2, and the nearest tile where the Scout may stand once X's territory belongs to civilisation 0 (UNIT-190, UNIT-200) is `u`, from which a tile owned by civilisation 3 is within the Scout's sight. When civilisation 0's `MeleeAttack` captures X, then the command's events contain, in this order, `CityTransferred { city: X, from: 1, to: 0, how: 'captured' }`, `UnitMoved { unit: <Scout>, cause: 'expelled' }` ending on `u`, `TilesRevealed { civ: 2, unit: null }` (the expulsion is neither MAP-970 call 1 nor call 2, so the tiles are revealed by settle step 3) and `CivsMet { a: 2, b: 3 }` (settle step 4); `diplomacy.pairs['2:3'].met` equals the current turn, and X's worked tiles are the citizen manager's assignment for X's new territory (settle step 2). No `CivsMet` precedes the `UnitMoved`, and the settle pass that follows the one emitting `CivsMet` emits nothing.

**T18 (ARCH-560, ARCH-570, VIC-610, VIC-720) A victory inside `processRound` resumes the round.** Given the human (civilisation 0) on turn 172 with two space components finished and the third in `queue[0]` of a city with 4,900 of 5,000 progress and 200 production per turn, when the last civilisation's `EndTurn` runs `processRound`, then step 6 completes the component, `VictoryAchieved { civ: 0, type: 'science' }` is emitted, `meta.phase` is `'ended'`, `victory.resume` is `{ phase: 'player', activeCiv: 0, nextStep: 7 }`, the last `history.turns` record has `turn` 172, `meta.turn` is still 172, no `TurnStarted` is emitted and the progress of the tech in civilisation 0's research `queue[0]` (far from completion) is unchanged by the round (step 7 did not run). When the human then applies `ContinueAfterVictory`, the events contain `GameContinued { civ: 0 }` and `TurnStarted { turn: 173 }`, that tech's progress grows by civilisation 0's science total from the rerun step 2, `history.turns` has the same length with its last record (turn 172) updated in place, `victory.continued` is true, `victory.resume` is null, and `meta` holds `turn` 173, `phase` `'player'` and `activeCiv` 0. A second `ContinueAfterVictory` is refused with `ERR_TURN_CONTINUE_NOT_ALLOWED`.

**T19 (ARCH-465, TRADE-110, CITY-620, CITY-670) Item gates refuse and block.** Given a civilisation that knows `tech.the_wheel`, has no Commercial Hub or Harbor and no `tradeRoute.capacity` effect (capacity 1, TRADE-200) and owns 1 Trader, when it applies `SetQueue` for city c with `[{ kind: 'unit', id: 'unit.trader' }]`, then the result is `{ ok: false, reason: 'ERR_TRADE_TRADER_LIMIT', params: { owned: 1, max: 1 } }` and the state is unchanged. Given instead that it owns no Trader, and cities b and c (b's ID lower) each have a Trader in `queue[0]`, b with enough progress to complete this round and c with 400 progress (the cost once one Trader is owned: 30 + 10 x 1 production, no cost modifier applying), when `processRound` runs, then b's Trader completes (`ItemProduced`, `UnitCreated { cause: 'trained' }`), and at the start of c's production step the trade gate answers `'blocked'` for mode `'complete'`: c's Trader stays in `queue[0]` with progress 400, c's production goes to `overflow` (CITY-620 step 3), and no `ItemProduced` is emitted for c.

**T20 (ARCH-490, ARCH-500, VIC-105) A spectator game is created and played without a player phase.** Given a spectator setup (seed `"arch-t20"`, `mapsize.small`, `maptype.continents`, two seats with `human: false`, `cityStateCount` 3), when `createGame` runs, then `meta.phase` is `'ai'`, `meta.activeCiv` is 0, `log.entries` holds exactly one event, `GameCreated { seed: 'arch-t20' }` with `seq` 0, `log.nextSeq` is 1, the three city-states each own one city (CS-080), each major's `explored` includes its start tile while its `seen` is empty (MAP-990), and every unit `createGame` created (each major's starting units, VIC-110, and each city-state's Warrior and Archer, CS-080) has `moves` equal to `maxMoves` and `maxMoves` equal to UNIT-030's value for it (8, that is 2 MP, for a `unit.warrior` with no `moves.flat` effect), because the reactions to the setup `UnitCreated` events ran (ruling E15); a second `createGame` with the same setup gives the same `hashState`. When `SyncAIHost` plays one round, every living civilisation ends its turn in CivId order, `processRound` runs, and `meta` holds `turn` 2, `phase` `'ai'` and `activeCiv` 0, so the host continues with the next round without waiting for input.

---

## 10. Out of scope

- Multiplayer, hot-seat, networking and any server (decisions: single player only).
- World wrap (ruling B8). Adding it later touches distance, neighbours, pathfinding and rendering (ADR-0004).
- Touch and mobile input (ruling D8); screen-reader play (`_check-completeness.md` G10).
- WebGPU rendering; WebAssembly; native or Electron packaging; offline installation (service worker).
- An in-game mod manager. The ruleset is JSON, but loading other rulesets is a development activity only.
- Localisation beyond English. The string pipeline is ready (ARCH-780); other languages are not shipped.
- Cloud saves, accounts, telemetry, analytics, achievements.
- Command replays across builds (ARCH-720), and a Civ VI-style support-unit stacking layer (one military plus one civilian per tile, decision 2).
- Time-bounded AI search: AI loops are bounded by work, never by the clock (ARCH-540).
- Whole-engine-in-a-worker designs (rejected, ADR-0006).

---

## 11. Derivation

- **Architecture model** (one plain `GameState`, `applyCommand` returning events, shared commands for UI and AI, worker planning with main-thread re-validation, sfc32 state in the game state, no transcendental `Math`, IndexedDB gzip saves with integer migrations): `tech-arch.md` 3.1 to 3.8 and ruling D2. Precedents: the Command pattern (Game Programming Patterns), boardgame.io's PRNG-in-state, Unciv's transient caches and headless simulation, MDN on `Math` precision. Rejected: civ-clone's whole engine in a worker (documented leaks and rebuilds, `tech-arch.md` 1.3).
- **Changes from `tech-arch.md`:** per-system slices instead of fields on `Civ` and `City`, so parallel work packages add files (`agent-workflow.md` 3.5); integer tenths for economy numbers (ruling D3) while quarter movement points are kept; `Relation` replaced by `diplomacy.md` 3.13's pairs and views; history in `_check-completeness.md` G4's delta form; `PlaceDistrict` folded into `SetQueue`; AI memory moved into a slice written by `SetAIMemory`, so it is saved and replayed; combat roll band 90 to 110 (ruling B9) left to UNIT; chunks 8 x 8 (`engine-art.md` 3.7) instead of 16 x 16.
- **Changes from `ai.md` 3.7:** "50 ms per civ; one timer slice per civ" becomes work-bounded planning with a 150 ms p95 budget per major, because a time cutoff breaks determinism and the full-scope AI also plans districts, religion, trade, diplomacy and naval operations; the total still meets ruling B12's 2 s.
- **Changes from `mapgen.md` 3.10:** simplex-noise is replaced by our own integer noise, so map generation uses no floating point; `cyrb128` seeding is kept.
- **Stack and pins:** `engine-art.md` 1.2 and 3.1 (ruling D1), re-verified against the npm registry on 2026-11-30. Added by this document, each the newest release at least 14 days old on that date: ajv 8.20.0 (2026-04-24), fast-check 4.10.2 (2026-09-19; 4.10.3 and 4.11.0 are under 14 days old), @types/node 24.19.2 (2026-10-09, Node 24 line), @babel/core 7.29.13 (2026-11-04, peer of @preact/preset-vite), @vitest/coverage-v8 5.1.0 (matches vitest). Node 26 in CI follows ruling D1 (`agent-workflow.md` 3.7 said Node 22).
- **Repository, lanes, hot spots, generated registries, guard and CI:** `agent-workflow.md` 3.2 to 3.7 and ruling D7; system lanes split as in `agent-workflow.md` 3.5 with the full system list.
- **Rendering and budgets:** `engine-art.md` 3.3 and 3.7 (layout, chunks, 2,400 sprites, 16.7 ms target, 33 ms CI gate), `tech-arch.md` 3.9 and 3.12 (layers, pitfalls), ruling B12 (2 s for all AI turns).
- **Hex conventions:** Red Blob Games via `tech-arch.md` 1.1 and 3.5; ruling B8.
- **2026-12-02 revision of version 1:** the contract additions requested in the design documents' section 6 lists were merged before M0 rather than one contract package at a time, because about 20 separate increments of `CURRENT_SCHEMA_VERSION`, each with a migration and a save fixture, would have preceded the first real save (ARCH-120, ARCH-690). The cross-document checks added the engine pieces several documents needed but none could own: the settle pass (ARCH-445: CITY-145, CITY-240, MAP-970 call 3 and DIP-030 run after the state settles, in a fixed order, because system order would refresh visibility, order 30, before cities moves units, order 110), item gates (ARCH-465: cities, order 110, cannot import trade, religion or citystates), `addGold` and `addFaith` (ARCH-450: gold and faith change in a dozen systems), memoised-cache revisions per step (ARCH-290: one `EndTurn` runs 25 steps), `MapGenResult` passed to `init` (ARCH-490) and `runRoundSteps` (ARCH-560, VIC-720). The conquest victory was removed with VIC-455 (decision 3 lists exactly three victories).
- **Second consistency round (2026-12-02, rulings E10, E12, E15, E18 to E22):** `createGame` runs the reactions and the settle pass of its setup events without delivering them (ARCH-490, E15), because the units reaction to `UnitCreated` is what gives a new unit its movement; every cross-system export a design document names is in Table 3.1b (E21), including the districts and wonders exports through which cities changes sites and buildings it does not own (ARCH-450 (a)) and movement's `moveUnitTo` for combat's advance and capture move-in; `difficultyRow` moved to `rules/engine` because diplomacy and world, both earlier than victory, read it (ARCH-100); effect parameters may be lists and objects (Table 3.8); content-registry.md's CI checks got a script (ARCH-745); human commands are refused during the AI phase, except `SetPin`, which is queued, so the worker copy cannot diverge (ARCH-520).
- **Final follow-ups (2026-12-02, rulings F2 and F5):** the wonders exports in Table 3.1b are for cities, not great people (DIST-990; cities applies the `wonderProduction` grant, GP-760); `completeBuilding` serves production and purchase, not building grants (DIST-495); `SetQueue` locks only a district's cost and removes a moved wonder site's queue items (CITY-580); only a `MeleeAttack` capture moves in with cause `order`, an advance that captures keeps cause `advance` (UNIT-580, UNIT-740); the readers of `isHalfKnown` and `bestUnitKnownByHalf` include units-combat.md's; Table 2.3 records the pre-approved `sim:smoke` fallback (F2); ARCH-760 does not repeat a constant stored only as a ruleset field (F5).

---

## 12. Tuning notes

- **Watch nightly:** per-civilisation AI planning p95 and max by game turn (late-game growth is the risk), `processRound` p95, the size of a late-game save and its structured-clone time, frame time while panning, and the number of logged events per turn.
- **First levers when AI time grows:** the AI node caps in `ai.md` (fewer candidate tiles per settle search, fewer tactical candidates), caching `reachable` per unit per state revision, and splitting danger-map rebuilds to once per civilisation turn. Do not add time cutoffs.
- **First levers when frame time grows:** `CHUNK_REBUILDS_PER_FRAME`, `CHUNK_SIZE` (8 to 12), strategic-view threshold `STRATEGIC_ZOOM`, and the number of overlay glyphs drawn per chunk.
- **State size:** if structured clone exceeds 20 ms, trim `Civ.seen` to fields the fog renderer uses and lower `LOG_KEEP_TURNS`; never move derived data into `GameState`.
- **Table ranges:** if simulations log strength differences beyond ±100 or combat strengths above 150, widen `COMBAT_BASE_X100` or `AI_POWER_X100` in their generators (the end values already clamp safely).
- **Goldens:** a change to `RNG_WARMUP`, the stream list or the round order changes every golden; such changes go in one contract work package with `golden:update`.

# ADR 0005: Game data in schema-validated JSON

## Status

Accepted, 2026-11-30. Implements canonical ruling D4. Architecture rules ARCH-730 to ARCH-780. Adds the dependency ajv 8.20.0 (dev only).

## Context

The game has hundreds of content entries (terrains, resources, improvements, 40 techs, units, buildings, districts, 18 wonders, policies, beliefs, great people, six civilisations, city-states) and hundreds of tunable constants. Balance will be tuned for months by work packages driven by nightly simulations. Numbers written into code drift from the design documents, are hard to review and invite magic numbers; content changes would collide with code changes in parallel work. Unciv keeps its ruleset as data and does not serialise it into saves. The Civilopedia must be generated from the same data so its text cannot drift (`_check-completeness.md` G9).

## Decision

- All game content and numbers live in `data/rules/**/*.json` (one file per content area, plus `constants/<prefix>.json` per design document), listed in `data/rules/manifest.json` with a ruleset version. Code holds no game numbers. The design documents are the initial source; once the content work package lands, the JSON is authoritative and tuning changes the JSON.
- Every file has a JSON Schema (draft 2020-12) in `data/schema/`, strict (`additionalProperties: false`). Shared definitions mark how numbers convert: `amount` (whole units, one decimal, converted to integer tenths), `moves` (quarters of a point), `int`, `pct`, `id`.
- `npm run data:check` validates with **ajv 8.20.0** (devDependency) and then runs `buildRuleset`, the environment-agnostic loader that converts units, freezes the result, checks references, uniqueness, effect parameters and i18n keys, and computes a ruleset hash. The browser loads the JSON with `import.meta.glob` and runs the same `buildRuleset`; ajv is not shipped to players.
- Content bonuses are data (`effects` arrays of typed effect kinds); each effect kind is one code file plus one schema file, composed by `npm run gen`.
- Constants are typed through a generated interface (`ctx.rules.constants.CITY.NAME`).
- Text lives in `data/i18n/en/*.json`; content names derive from content IDs.
- Mechanics tests use a frozen fixture copy of the ruleset with inline overrides, so tuning never breaks them.

## Consequences

- Tuning is a data-only change that CI validates in seconds; reviewers see numbers next to IDs.
- The schema catches typos, wrong units and missing references before any test runs.
- Saves record the ruleset version and hash; tuning changes do not break saves, renamed IDs need a migration.
- The schema-driven converter is a small piece of infrastructure we own; its tests are part of the contract work package.
- Runtime validation in the browser is limited to `buildRuleset`'s checks; a malformed file that passes CI cannot reach players because data is bundled at build time.
- The ruleset types in `src/data/ruleset.ts` must be kept in step with the schemas by contract work packages; `data:check` plus the typed loader detect a mismatch.

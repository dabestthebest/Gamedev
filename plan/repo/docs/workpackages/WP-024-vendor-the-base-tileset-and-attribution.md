# WP-024: Vendor the base tileset and attribution

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | G |
| Type / size | art / M |
| Depends on | [WP-007](WP-007-transcribe-the-vertical-slice-ruleset-and-strings.md) |
| Unblocks | [WP-036](WP-036-build-and-validate-the-asset-pipeline.md), [WP-164](WP-164-vendor-and-ship-sound-and-music.md) |
| Human checkpoint | PT-1 |
| Owned rules | `ART-010..ART-060`, `ART-500..ART-540` |

## Scope and deliverables

Pin the accepted art sources and licence records; prove each vendored base asset maps to reproducible source and attribution.

- **Owns in the game repo:** `art/**`, `vendor/**`, `CREDITS.md`, `src/generated/credits.json`, `tests/unit/generated/credits.json`, `tests/acceptance/wp-024-vendor-the-base-tileset-and-attribution.test.ts`, `docs/progress/log/WP-024.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/art-audio.md](../design/art-audio.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Art direction

Canonical input: [art-audio.md](../design/art-audio.md#21-art-direction).

- **ART-010** The look is "low-poly diorama map, flat-glyph interface" (ruling D5). Map terrain, features, improvements, city centres, districts and wonders are Kenney Hexagon Kit 1.0 isometric `_N` renders (CC0). Everything the kit lacks (units, resources, techs, policies, beliefs, great people, leaders, yields) is a game-icons.net glyph on a badge (2.5). Interface panels are CSS only, with no bitmap frames. Fonts are Cinzel (headings) and Inter (body).
- **ART-020** One glyph library only: every glyph comes from `@iconify-json/game-icons` 1.2.4 (ARCH Table 2.1). No emoji, no other icon set, no hand-drawn or generated images.
- **ART-030** Readability rules: hills always show raised relief (a hill model or a plinth); units are always drawn above terrain (ARCH Table 3.13 layer 5); badges contain no text; colour is never the only cue (each owner, class and state also differs by glyph, shape or emblem).
- **ART-040** Era progression shows through glyph changes, city props (ART-240) and road styles (ART-260), not new terrain art.
- **ART-050** The fallback direction (Kenney Hexagon Pack, flat 120 x 140 hexes, layout size 69.28 x 70, `research/engine-art.md` 3.10) is used only if a planner ADR switches to it after ART-730 fails; this document does not specify it further.
- **ART-060** Interface theme tokens are CSS custom properties in `src/client/ui/theme.css`, one value per token; this rule is the only place their values are set (`ui-ux.md` UI-060 sets none). Surfaces and type: `--bg #1b2633`, `--panel #2a3a4c`, `--text #e8eef2`, `--text-dim #9fb0bf`, `--font-heading "Cinzel"` (weight 600), `--font-body "Inter Variable"` at 14 px. State colours, used in the roles of `ui-ux.md` table 3.13: `--positive #35dda4`, `--negative #D55E00`, `--warning #f99060`, `--info #56B4E9`, `--active #F0E442`, `--done #009E73`, `--gold #f2c14e`; while the `colourBlind` setting is Tritanopia, `--info` is #CC79A7 instead (UI-930). Every state value, the Tritanopia `--info` included, has a WCAG contrast ratio of at least 3:1 against `--panel` (6.65, 3.00, 5.08, 5.03, 8.78, 3.40, 6.92 and 3.79:1 in the order listed); `ui-ux.md` UI-940's CI check computes these ratios from `theme.css`.

### 2.7 Vendoring, manifest and sources

Canonical input: [art-audio.md](../design/art-audio.md#27-vendoring-manifest-and-sources).

- **ART-500** Third-party source files live under `vendor/` exactly as table 3.1 lists; nothing else is vendored. `vendor/music/` is listed in `.gitignore` (originals total several hundred MB); every other vendored file is committed.
- **ART-510** `tools/vendor-assets.ts` (run as `npm run vendor`, or `npm run vendor -- --pin`; the `vendor` script of ARCH Table 2.3, `node tools/vendor-assets.ts`) reads `art/sources.json`, downloads each entry whose `path` is missing from its `url`, and fails with `ERROR vendor: <path>: sha256 mismatch` unless the file's SHA-256 equals `sha256`. With `--pin` it writes the computed hash into entries whose `sha256` is `null`. kenney.nl answers scripts with HTTP 403, so Kenney files come from the CC0 mirror pinned in table 3.1; a human may instead copy files from the official zips to the same paths and pin them.
- **ART-520** `art/sources.json` is an array sorted by `path` of `{ path, url, title, author, licence, licenceUrl, origin, originAuthor, modified, sha256 }`: `licence` is an SPDX identifier; `origin` and `originAuthor` name the original work when the file came through Unciv (from Unciv's `docs/Credits.md` at the pinned commit); `modified` is null or a short description ("cropped, recoloured, packed into an atlas"; "trimmed, loudness-normalised and re-encoded as MP3").
- **ART-530** `vendor/game-icons/` holds `license.txt` and `authors.json` = `{ names: { <glyph>: [<folder>, ...] }, folders: { <folder>: { display: <name>, licence: "CC-BY-3.0" | "CC0-1.0" } } }`, generated once by `vendor-assets.ts` from the recursive git tree and `license.txt` at the pinned commit. A folder's `display` is the `license.txt` contributor entry (the text after `- ` up to the first comma or ` - CC0`) whose name, lower-cased with every non-alphanumeric character removed, equals the folder name with every `-` removed (`heavenly-dog` gives HeavenlyDog, `andymeneely` gives Andy Meneely, `viscious-speed` gives Viscious Speed); `lucasms` is mapped explicitly to Lucas. Its `licence` is `CC0-1.0` when the entry ends in ` - CC0` (Viscious Speed, Zeromancer), else `CC-BY-3.0`. A folder that matches no entry (`badges`, `various-artists`) gets no `folders` entry, so licence:check L4 fails if one of its glyphs is used. Glyph SVG bodies are read from `node_modules/@iconify-json/game-icons/icons.json` (viewBox 0 0 512 512).
- **ART-540** `art/manifest.json` (hand-edited, lane G) holds: `layout {sizeX, sizeY, originX, originY}` (ART-100), `crop {x, y, w, h}`, `anchor {x, y}`, `remapKeys` (table 3.2 keys), `remaps` (named remap lists: terrain, feature and special remaps of table 3.2), `frames` (`{ id, src, remap: string[], terrainVariants: boolean }`, one per frame of table 3.3), `glyphs` (key to glyph name for every row of 3.6 only; `build-art` computes the ART-350 rule results), `sounds` (table 3.8 rows) and `music` (table 3.11 rows).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-024-AC1 — Package outcome.** Pin the accepted art sources and licence records; prove each vendored base asset maps to reproducible source and attribution.
2. **WP-024-AC2 — `ART-010`, `ART-020`, `ART-030`, `ART-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-024-AC3 — `ART-050`, `ART-060`, `ART-500`, `ART-510`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: State tokens (ART-060, UI-940). Read from `theme.css`, each of `--positive`, `--negative`, `--warning`, `--info`, `--active`, `--done` and `--gold`, and `--info`'s Tritanopia value #CC79A7, has a WCAG contrast ratio of at least 3:1 against `--panel` #2a3a4c (`--negative` #D55E00: 3.00:1); with `--negative` set to #e03c31 (2.69:1) the check fails.
4. **WP-024-AC4 — `ART-520`, `ART-530`, `ART-540`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-024-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-024-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run licence:check` and `npm run art:check` once their owning pipeline is present.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-024.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.

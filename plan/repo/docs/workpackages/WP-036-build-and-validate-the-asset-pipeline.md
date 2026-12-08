# WP-036: Build and validate the asset pipeline

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | H |
| Type / size | art / M |
| Depends on | [WP-024](WP-024-vendor-the-base-tileset-and-attribution.md) |
| Unblocks | [WP-037](WP-037-produce-the-first-atlas-for-the-renderer.md), [WP-190](WP-190-produce-final-palettes-and-emblem-assets.md) |
| Human checkpoint | PT-1 |
| Owned rules | `ART-560..ART-610`, `ART-640..ART-670` |

## Scope and deliverables

Build deterministically from supplied assets and test licence failures; the renderer consumes this output before the final calibration pass.

- **Owns in the game repo:** `tools/build-art.ts`, `tools/art/**`, `tools/licence-check.ts`, `tests/acceptance/wp-036-build-and-validate-the-asset-pipeline.test.ts`, `docs/progress/log/WP-036.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/art-audio.md](../design/art-audio.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.8 Art build tool

Canonical input: [art-audio.md](../design/art-audio.md#28-art-build-tool).

- **ART-560** `npm run art` (`tools/build-art.ts`, ARCH Table 2.3) writes, from the manifest, sources, vendor files, the iconify package and the content IDs of `data/rules/*.json` (ART-350): `public/assets/atlas/map-<n>.png` and `.json` (every map frame); `public/assets/atlas/icons-<n>.png` and `.json` (the badge shape frames below; one frame `g/<glyph-name>` per distinct glyph name that any key uses, rasterised white at `GLYPH_RASTER_PX`; one outlined frame `go/<glyph-name>`, with a 3 px #0b1118 outline, per glyph name used by a `yield/`, `stat/` or `map/` key); `src/generated/glyphs.json` (`{ <key>: <glyph-name> }` for every 3.6 row and every ART-350 rule result, sorted by key; the renderer and `<Badge>` resolve keys through it); `public/assets/ui-icons.svg` (ART-440); `src/generated/credits.json`; `CREDITS.md`; `art/contact-sheet.png`; `art/build-report.json` (frame count, pages, GPU bytes, warnings). Badge shapes are rasterised white at twice their table 3.4 map size, each with a separate rim frame (`<frame>_rim`) whose rim is twice the table 3.4 rim width: `b/shield144` (144 x 166, rim 8 px); `b/circle128`, `b/circle96` and `b/circle88` (rim 8 px), `b/circle80` (rim 6 px) and `b/circle48` (no rim frame); `b/hex112`, `b/hex128` and `b/hex144` (pointy-top hexagons by width, rim 6 px). Each map badge uses the frame of its own map size (shield 72 x 83; circles 64, 48, 44, 40 and 24; hexagons 56, 64 and 72), drawn at scale 0.5 in world units. With 432 distinct glyph names, 26 outlined frames and 17 shape frames (475 frames), the trimmed icon frames are expected to fit one 2048² page (about 91% of its area with padding and extrusion; section 11). It finishes in at most 60 s.
- **ART-570** Map frames: crop (ART-110), remap (ART-300), terrain variants, trim transparent borders, then pack. Glyph and outlined frames are trimmed the same way; shape frames are not. Atlases use maxrects-packer with 2048 x 2048 pages, padding `ATLAS_PADDING`, extrusion `ATLAS_EXTRUDE`, no rotation, input sorted by frame ID. The Pixi spritesheet JSON records each frame's trim (`spriteSourceSize`, and `sourceSize` 192 x 256 for map frames or the raster size for icon frames) and its anchor in source-size space (map frames ART-110; icon frames 0.5, 0.5).
- **ART-580** Output is deterministic: identical inputs give byte-identical JSON, SVG and Markdown (sorted keys, 2-space indent, LF) and PNGs with identical decoded RGBA, written by sharp with `compressionLevel 9`, `adaptiveFiltering false`, `palette false` and no metadata.
- **ART-590** `npm run art:check` rebuilds into a temporary directory and fails, with `ERROR art:<check>: <detail>`, if any output differs (PNGs compared by SHA-256 of decoded RGBA; the contact sheet is review-only and not compared), if ART-350, ART-360 or ART-370 is violated, if a frame's `src` is missing, or if atlas pages exceed `ATLAS_MAX_PAGES` (GPU estimate pages x 2048² x 4 B x 4/3 must stay within ARCH Table 3.16's 96 MB). PNG outputs are compared only on linux-x64, the CI image (sharp 0.35.5 ships the same prebuilt libvips on every linux-x64 machine): committed PNGs must come from a linux-x64 run (CI or an agent's Linux VM), and on any other platform `art:check` prints `WARN art:png-skipped` and runs every other check.
- **ART-600** The contact sheet shows every map frame in a 10-column grid of 200 x 290 px cells, each frame at 100% with its ID below it, for PR review (`.agents/skills/visual-check`).
- **ART-610** `client/boot` loads every atlas page before `__game.ready`; audio loads after the first user gesture (ART-860).

### 2.9 Credits and licence check

Canonical input: [art-audio.md](../design/art-audio.md#29-credits-and-licence-check).

- **ART-640** **Asset licences** (files under `vendor/` and `public/assets/`, and every `sources.json` entry): `CC0-1.0`, `CC-BY-3.0`, `CC-BY-4.0`, `OFL-1.1`, `MIT`, `Apache-2.0`. Any NC, ND or SA variant, any GPL, LGPL, AGPL or MPL licence, the Pixabay licence and any unknown licence are forbidden.
- **ART-645** **Software licences** (runtime dependencies, L6): `MIT`, `Apache-2.0`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, `0BSD`, `OFL-1.1`, `CC0-1.0`, `CC-BY-3.0`. A runtime dependency is every `packages` entry of `package-lock.json` other than the root that is not marked `"dev": true` (pixi.js 8.23.0 brings `earcut` (ISC), `tiny-lru` and `@webgpu/types` (BSD-3-Clause), `research/_work/engine-art/npm_versions2.txt`). Its licence is the entry's `license` field, read as an SPDX expression: an `OR` expression passes when any alternative is allowed, an `AND` expression when every part is. Any NC, ND or SA variant, any GPL, LGPL, AGPL or MPL licence, and a missing or unknown licence are forbidden.
- **ART-650** `npm run licence:check` (`tools/licence-check.ts`) fails with `ERROR licence:<L>: <path>: <reason>` when: L1, a file under `vendor/` (except `vendor/music/`) has no `sources.json` entry or its SHA-256 differs; L2, an entry lacks a field or has a licence outside ART-640; L3, a file under `public/assets/` is not an output of `art/manifest.json` traceable to at least one entry or glyph; L4, a used glyph's folder has no licence in `authors.json`; L5, `credits.json` omits a CC BY author whose work ships or lists an author whose work does not; L6, a runtime dependency in `package-lock.json` (ART-645) has a licence outside ART-645.
- **ART-660** Credits content, in `ui-ux.md` UI-980's order and with its section names: **Map art**: "Hexagon Kit by Kenney (kenney.nl), CC0". **Icons**: "Icons made by <display names of every folder whose glyphs ship, in case-insensitive code-point order> (game-icons.net), CC BY 3.0, recoloured and rasterised", with CC0 folders named separately. **Music**: per track of table 3.11 (the stinger included), `"<Title>" Kevin MacLeod (incompetech.com)` / `Licensed under Creative Commons: By Attribution 4.0 License` / `http://creativecommons.org/licenses/by/4.0/`. **Sounds**: per CC BY file, `"<origin title>" by <originAuthor> (<origin>), <licence>[, changes were made], trimmed, loudness-normalised and re-encoded as MP3`; then "Kenney (kenney.nl), CC0" and the CC0 origin authors as courtesy. **Fonts**: "Cinzel by Natanael Gama" and "Inter by Rasmus Andersson", SIL Open Font License 1.1. **Code and design**: each runtime dependency (ART-645) with its version and licence.
- **ART-670** `src/generated/credits.json` is `{ version: 1, sections: [{ id, headingKey, lines: [{ text, licence, licenceUrl }] }] }`; `CREDITS.md` renders the same content. The credits screen, reached from the main menu (`ui-ux.md`), shows `credits.json` verbatim.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-036-AC1 — Package outcome.** Build deterministically from supplied assets and test licence failures; the renderer consumes this output before the final calibration pass.
2. **WP-036-AC2 — `ART-560`, `ART-570`, `ART-580`, `ART-590`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-036-AC3 — `ART-600`, `ART-610`, `ART-640`, `ART-645`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Software licences (ART-645). Given `package-lock.json` whose runtime entry `node_modules/earcut` has `license` ISC, L6 passes; given a runtime entry with `license` GPL-3.0, `licence:check` fails with `ERROR licence:L6:`; given the same entry marked `"dev": true`, L6 passes; given `license` `(MIT OR GPL-3.0)`, L6 passes.
4. **WP-036-AC4 — `ART-650`, `ART-660`, `ART-670`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-036-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-036-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run licence:check` and `npm run art:check` once their owning pipeline is present.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-036.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.

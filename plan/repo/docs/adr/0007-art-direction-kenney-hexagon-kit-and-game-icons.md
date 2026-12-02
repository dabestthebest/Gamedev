# ADR 0007: Art direction: Kenney Hexagon Kit and game-icons glyphs

## Status

Accepted, 2026-11-30. Implements canonical ruling D5 and decision 11. Details in `docs/design/art-audio.md` (ART). Architecture rules ARCH-790 to ARCH-810.

## Context

The user chose an external free art pack loaded as image files over art drawn in code, emoji or generated pixel art (decision 11). No free pack covers everything a Civ-like needs: terrain, hills, mountains, water, forests and improvements in one style, plus units from galleys to tanks, districts, wonders, resources, techs, policies, beliefs and leaders. Unciv mixes many sources and carries about 900 lines of per-icon credits. Licences must allow redistribution in a static web build, with attribution where required, and a CI check must prove it.

`engine-art.md` 3.3 measured the Kenney Hexagon Kit's isometric renders (CC0): water, coast, hills, mountains, forests, farms, mines and settlements in one low-poly diorama style, with raised hills and mountains that answer the Civ VI hill-readability complaint. game-icons.net (CC BY 3.0) has glyphs for every unit line and most other concepts in one consistent style.

## Decision

- **"Low-poly diorama map, flat-glyph interface."** Map terrain, features, improvements and settlements use Kenney Hexagon Kit v1.0 isometric renders (CC0), cropped to one window and palette-remapped for terrains the kit lacks.
- Everything else (units, districts, wonders, resources, techs, policies, beliefs, great people, city-states, leaders, yields) uses **game-icons.net glyphs** (CC BY 3.0), rasterised white on a small set of badge shapes in civilisation colours, from one glyph library only.
- The interface is CSS panels (dark slate palette) with self-hosted Cinzel headings and Inter body text (OFL-1.1).
- Roads, rivers and borders are drawn procedurally on the ground plane; the strategic view, minimap and replay map are flat procedural hexes.
- Assets are vendored with their licence files (`vendor/`), built deterministically by `tools/build-art.ts` (sharp 0.35.5, maxrects-packer 3.0.0) into 2048 x 2048 atlas pages, with `art/sources.json` recording source, author and licence of every file.
- A credits screen lists the authors actually used; `npm run licence:check` fails CI if a shipped asset lacks a sources entry or carries a non-commercial, no-derivatives or GPL licence.
- The fallback, if the isometric projection fails its calibration screenshot test or proves too costly, is the Kenney Hexagon Pack (CC0) in flat top-down style; rules are unaffected because pixel layout lives only in the client.

## Consequences

- One coherent look with two sources and short credits.
- Units read as Civ VI-style flags at every zoom level; era progression shows through glyph changes, not new art.
- The layout size comes from the art manifest, so a fallback changes data, not code.
- The art build is part of CI (`art:check`), so atlases cannot drift from their sources.
- kenney.nl blocks scripted downloads; the files come from a pinned CC0 mirror or a human drops the official zip into `vendor/` (human checkpoint HC-0).
- Glyph badges are less rich than bespoke unit art; human art checkpoints judge legibility.

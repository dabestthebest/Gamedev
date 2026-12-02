# ADR 0004: Hex layout: pointy-top, odd-r storage, axial algorithms, no wrap

## Status

Accepted, 2026-11-30. Implements canonical ruling B8. Architecture rule ARCH-260, ARCH-800.

## Context

The user chose a hex grid with one military and one civilian unit per tile (decision 2). Civilization V and VI use pointy-top hexes in offset rows (NE/E/SE/SW/W/NW directions, river flags on edges). Red Blob Games recommends cube or axial coordinates for algorithms (distance, rings, lines, pathfinding) and offset coordinates for rectangular storage. The art direction (Kenney Hexagon Kit isometric renders, ADR 0007) is drawn for pointy-top hexes. World wrap would touch distance, neighbours, pathfinding, visibility and rendering, and a map for 2 to 4 civilisations does not need it (`tech-arch.md` 3.5).

## Decision

- **Pointy-top** hexes, rows running north (row 0) to south.
- **Storage in odd-r offset coordinates**: odd rows shifted right by half a hex; `TileIndex = row × width + col`.
- **Algorithms in axial coordinates** `(q, r)`, with `s = -q - r` where cube form helps: `q = col - (row - (row & 1)) / 2`, `r = row`, and back. Directions 0 to 5 are E, NE, NW, W, SW, SE; distance is `(|dq| + |dq + dr| + |dr|) / 2`; rings, spirals and lines follow Red Blob Games.
- **Rivers on edges**: each tile stores a 6-bit mask (bit d = river on the edge toward direction d), mirrored on the neighbour, plus ordered river paths for rendering.
- **No world wrap** in version 1: neighbours outside the rectangle do not exist.
- All hex math is in `src/core/hex.ts` (integers only). Pixel conversion lives only in the client (`src/client/render/layout.ts`), using the layout size from the art manifest.

## Consequences

- One small, well-documented coordinate module serves rules, AI, mapgen and rendering; property tests check its identities.
- Storage is a flat array that maps directly to the rectangular map and to JSON.
- Rules never handle pixels, so the art direction can change (for example to the Hexagon Pack fallback) without touching rules.
- Duplicated river bits need an invariant (each bit mirrored on the neighbour).
- Adding wrap later means changing neighbours, distance, pathfinding heuristics, visibility, chunk drawing and the camera; it needs its own ADR and a schema migration if map storage changes.

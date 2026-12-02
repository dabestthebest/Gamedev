# ADR 0001: Web stack: TypeScript, Vite, PixiJS and Preact

## Status

Accepted, 2026-11-30. Implements canonical ruling D1. Architecture rules ARCH-010 to ARCH-050.

## Context

The user asked for "HTML ONLY if it's achievable"; otherwise the best engine for the scope (decision 12). The scope is a polished Civilization VI-style 4X: a hex map of up to 60 x 38 tiles with 4 to 6 sprites per tile, about 20 interface screens dense with numbers and tooltips, a rules engine of tens of thousands of lines, AI simulations in CI, and screenshot tests. A cloud coding agent builds it through text files, a command line and pull requests, with no editor GUI (decision 14).

`engine-art.md` 3.2 scored five options. A static TypeScript web app (30 of 30) beat Phaser 4 (25: no widget system, so the screens would be DOM anyway), plain Canvas and JavaScript (22: no types for a large engine), Godot 4.7 web export (19: editor import step, GDScript only on the web, WebGL 2 issues on Safari, weaker CI testing) and Unity 6 (13: editor-centric scenes, licence activation in CI). Comparable browser 4X projects (freeciv-web, civ-clone) use the same split of a map renderer plus DOM panels.

## Decision

Build a static web application:

- **TypeScript 6.0.3** in strict mode with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `erasableSyntaxOnly`. TypeScript 7 is not used because typescript-eslint requires `<6.1` and TypeScript 7 has no compiler API yet.
- **Vite 8.3.8** for the dev server, the production build and Web Worker bundling. Output is `dist/`, deployable to any static host from any sub-path.
- **PixiJS 8.23.0** for the map, with `preference: ['webgl', 'canvas']` (Canvas fallback for odd GPUs and CI); the experimental WebGPU renderer is not used.
- **Preact 11.2.0 with @preact/signals 2.11.4** for every screen, panel, tooltip and banner, as DOM.
- **Vitest 5.1.0** (Node) for rules, AI and determinism tests; **Playwright 1.65.1** for browser tests; **ESLint 10.15.0 + typescript-eslint 8.73.0 + Prettier 3.10.1**.
- **Node 26 LTS** in CI, `engines >= 24`. Tools are TypeScript files run directly by Node (built-in type stripping), using package.json `imports` aliases (`#core/*`, `#rules/*`, ...) with explicit `.ts` extensions, so tools, tests and the browser share one module graph without tsx or tsconfig paths.
- Exact pins for every dependency (`docs/architecture.md` Table 2.1) and a committed lockfile. Any dependency change needs a new ADR.

## Consequences

- The game ships as HTML, JavaScript and asset files, which satisfies the user's first preference.
- The rules engine and AI are plain TypeScript with no DOM, so they run unchanged in Node for tests and simulations, in the browser and in a Web Worker.
- The many screens get text layout, scrolling, focus and accessibility from the DOM for free; PixiJS only draws the map.
- Agents work in a mainstream, well-typed stack with text configuration and one command per task.
- `erasableSyntaxOnly` rules out enums and namespaces; string-literal unions are used instead.
- We own a few small pieces that libraries would otherwise provide: the camera, the audio engine, the integer noise and the import-boundary checker.
- Native type stripping requires Node 24 or later on every machine that runs tools; the engines field enforces it.
- Moving to TypeScript 7 later is a separate ADR once typescript-eslint supports it.

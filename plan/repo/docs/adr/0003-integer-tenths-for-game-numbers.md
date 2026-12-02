# ADR 0003: Integer tenths for game numbers

## Status

Accepted, 2026-11-30. Implements canonical ruling D3. Architecture rules ARCH-210 to ARCH-250.

## Context

Civilization VI's numbers are not all integers: districts get +0.5 adjacency per neighbouring district, farms give +0.5 housing, percentage modifiers produce fractions, and loyalty pressure is a ratio. Floating-point arithmetic with only `+ - * /` is reproducible, but accumulated fractions drift in display ("9.999999") and percentage rounding then differs from what a tooltip shows. The economy research used floats; `tech-arch.md` 4 flagged the display drift. Movement needs quarter points because roads cost 0.5 and 0.25 movement. The player-feedback research asks that every number be explained, so the displayed number must be exactly the sum of its listed parts.

## Decision

- Every yield, stockpile, cost, progress value and other economic quantity is stored and computed as an integer number of **tenths** (`T10`): +2 science is 20, a 0.5 adjacency is 5, a 65-production Settler is 650.
- Naturally integral quantities stay unscaled integers: hit points, combat strength, experience, population, counts, turns, distances, ranges, envoys, era score, religious pressure, war-score points.
- Movement is in quarter points (`Q4`, 1 MP = 4). Percentages are integer percent (`Pct`).
- Integer helpers in `src/core/fixed.ts` (`idiv`, `mulDivFloor`, `pctOf`, `roundHalfUp`, `round5T10`, `isqrt`, `ipow`) are the only way to divide or apply percentages; each rule floors where its design document says.
- Ruleset JSON is written in the design documents' units (whole units, at most one decimal; movement in quarters of a point). The loader converts fields marked by the schema definitions `amount` and `moves`, so tuners edit "2", not "20".
- Every number shown to the player comes from a `Breakdown` whose parts sum exactly to its total; a percentage part carries its floored amount; caps appear as explicit parts. Display shows whole numbers, and one decimal for fractional yields and adjacency.
- An invariant checks that every number in the state is a safe integer.

## Consequences

- Fractions such as 0.5 adjacency and 0.5 housing are exact, and the tooltip total always equals the sum of its lines.
- Determinism needs no reasoning about float rounding; the same integers come out on every engine.
- Rules code must remember the scale: a literal 2 in rules code is a bug. The no-magic-numbers review rule and load-time conversion of all data and constants keep literals out of rules code, and tests assert exact tenths.
- Design documents stay in readable whole units; only code and saves see tenths.
- Values that need finer precision than tenths (none known) would need a separate unit and an ADR.

# ADR 0012 — Expose read-only district selectors

WP-077 and WP-077a consume `districtActive`, `baseDistrictType`, `districtAvailable`, `repairItems`, and `repairCost` through the public `src/rules/api.ts` facade (ARCH-170, ARCH-490). WP-077b re-exports the existing selectors with unchanged signatures. It does not change state, validation, or production rules.

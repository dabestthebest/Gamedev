# Content and balance authoring

This is a development workflow for a local checkout, not an in-game mod manager. Run npm commands from `game/` after `nvm use` and `npm ci`.

## Find the data

| What you want to change                 | Where to look                                                                                                                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit stats, costs, upgrades             | [`data/rules/units.json`](../data/rules/units.json) and [`unit-classes.json`](../data/rules/unit-classes.json)                                                                                   |
| Buildings, districts, wonders, projects | [`buildings.json`](../data/rules/buildings.json), [`districts.json`](../data/rules/districts.json), [`wonders.json`](../data/rules/wonders.json), [`projects.json`](../data/rules/projects.json) |
| Research and unlocks                    | [`techs.json`](../data/rules/techs.json); an item's `tech` and the matching tech's `unlocks` must agree                                                                                          |
| Policy trees and beliefs                | [`policies.json`](../data/rules/policies.json) (both tree rosters and policy records), [`beliefs.json`](../data/rules/beliefs.json), [`religions.json`](../data/rules/religions.json)            |
| Shared tuning values and AI             | [`data/rules/constants/`](../data/rules/constants/) by namespace and [`ai-profiles.json`](../data/rules/ai-profiles.json) for leaders and difficulties                                           |
| Map, resources, and other rosters       | [`data/rules/manifest.json`](../data/rules/manifest.json) lists the shipped files                                                                                                                |
| English text, icons, and catalog        | [`data/i18n/en/`](../data/i18n/en/), [`art/manifest.json`](../art/manifest.json), and the [content registry](../../plan/repo/docs/design/content-registry.md)                                    |

Check the field's [schema](../data/schema/) before editing. In [`common.schema.json`](../data/schema/common.schema.json), `amount` uses whole game units with up to one decimal place (`1.5` becomes 15 tenths in code); `moves` uses movement points in quarter-point increments (`1.25` becomes 5 quarters); `int` is a whole number; and `pct` is a whole percentage (`25` means 25%, not `0.25`). These units also apply to patches and nested effect fields. Content IDs are lower-case, such as `unit.swordsman`. Its English keys are `UNIT_SWORDSMAN_NAME` and `UNIT_SWORDSMAN_DESC`.

- **Trader:** Set the base production cost on `unit.trader.cost` in [`units.json`](../data/rules/units.json). Set the added cost per Trader already owned with `TRADE.TRADER_COST_STEP` in [`constants/trade.json`](../data/rules/constants/trade.json).
- **World rewards:** [`constants/world.json`](../data/rules/constants/world.json) defines `WORLD`, including camp, village, and first-discovery rewards. Camp reward edits apply to both gameplay and AI planning.
- **AI reward scoring:** [`constants/airewards.json`](../data/rules/constants/airewards.json) defines `AIREWARDS` for village and pillage valuation. These weights change AI choices, not the rewards players receive.

## Try a balance change before shipping it

Make a `trial.json` outside the shipped rules directory:

```json
{
  "units.json": { "unit.swordsman": { "cost": 75 } },
  "constants": { "TILE": { "BUILDER_COST_STEP": 4 } }
}
```

Record patches are keyed by **rules filename**, then **record ID**. Objects merge recursively; arrays are replaced, not appended. Constants use the special `constants` key, then the uppercase namespace and an existing constant name; supply just the new value, not a new `kind`. Run the same layout, turn budget, and seed for a baseline and trial:

```sh
npm run sim -- --games 1 --seed tuning-demo --size small --max-turns 30 --json baseline.json
npm run sim -- --games 1 --seed tuning-demo --size small --max-turns 30 --patch trial.json --json trial-results.json
npm run sim -- --games 1 --seed tuning-demo --size small --max-turns 30 --set TILE.BUILDER_COST_STEP=4 --json builder-only.json
```

`--set NAMESPACE.NAME=value` is a shortcut for constants only. When combined with `--patch`, `--set` wins for the same constant. A short run checks the setup; use more seeds and enough turns for the mechanic to appear before judging balance. To ship the example, edit the Swordsman in `data/rules/units.json` or the Builder step's `value` in [`data/rules/constants/tile.json`](../data/rules/constants/tile.json), then refresh and validate below.

## Add a unit or building

These recipes are for adding records to existing categories with existing mechanics. They do not require a new TypeScript ID, schema, or manifest entry.
To give the new ID an explicit icon, add an entry under `glyphs` in [`art/manifest.json`](../art/manifest.json); reuse an existing glyph key where appropriate.

**Unit — use Swordsman as a template**

1. In [`units.json`](../data/rules/units.json), add a new `unit.*` ID with the intended class, domain, era, stats, cost, and resource. Set `upgradesTo` or `replaces` only for the intended relationships.
2. For a unit unlocked by Iron Working, set `tech: "tech.iron_working"` and add the new ID to that record's `unlocks` in [`techs.json`](../data/rules/techs.json). Match the unit era to its unlock.
3. Add the new `UNIT_*_NAME` and `UNIT_*_DESC` keys to English text; Swordsman's keys are in [`data/i18n/en/barbarians.json`](../data/i18n/en/barbarians.json). Update the unit table in the [content registry](../../plan/repo/docs/design/content-registry.md) and the relevant [units design table](../../plan/repo/docs/design/units-combat.md).
4. Update the shipped snapshot below. The protected [WP-007 acceptance test](../tests/acceptance/wp-007-transcribe-the-vertical-slice-ruleset-and-strings.test.ts) asserts the exact unit roster and order. Update the expectation for the intentional addition only with human approval; do not remove the assertion. Repin mechanics fixtures only if the tests need the new unit.

**Building — use Granary as a template**

1. In [`buildings.json`](../data/rules/buildings.json), add a new `bld.*` record. Choose its district, tier, prerequisites, and cost. Granary uses `dist.city_center`, `yield.flat` for food, and `housing.flat` for housing.
2. For a building unlocked by Pottery, set `tech: "tech.pottery"` and add the ID to the Pottery record's `unlocks` in [`techs.json`](../data/rules/techs.json).
3. Add the new `BLD_*_NAME` and `BLD_*_DESC` keys; Granary's keys are in [`data/i18n/en/city.json`](../data/i18n/en/city.json). Update the [content registry](../../plan/repo/docs/design/content-registry.md) and the relevant [buildings design table](../../plan/repo/docs/design/districts-buildings-wonders.md).
4. Update the shipped snapshot below. The same protected WP-007 test asserts the exact building roster and order and also pins Granary's shipped cost. Update protected expectations only for an intentional, approved change, and repin fixtures only if mechanics tests need the new building.

**Beliefs:** Supply `aiTags` in `beliefs.json` as the sorted, deduplicated tags for the effect kinds. For example, `yield.flat` maps to `yields`, while `cost.pct` and `religionPressure.pct` together map to `["faithPurchase", "religionSpread"]`. The authoritative mapping is `beliefEffectTags` in [`tools/check-content.ts`](../tools/check-content.ts); an unmapped effect needs a tooling change, not a guessed tag. The protected [WP-071 acceptance test](../tests/acceptance/wp-071-transcribe-world-system-ruleset-data.test.ts) checks the shipped belief roster and selected tags.

## Check your content before updating the snapshot

Run `npm run data:check` as soon as you edit shipped content. It checks schemas and references and reports authoring omissions with the source file and content ID: missing English keys, missing catalog rows, unknown or inconsistent technology unlocks, policy-tree membership, and expected belief `aiTags`. For example:

```text
ERROR data/rules/units.json /unit.swordsman/tech: add unit.swordsman to tech.iron_working.unlocks in techs.json
```

Most records need nonblank `_NAME` and `_DESC` keys. Use the English bundle of a similar record; if the error names a specific bundle, add the key there. Place a catalog row in the content registry or, for categories documented separately, in the owning design table. An intentionally unshipped unlock can point to a documented future record, but an undocumented ID is an error. Run `npm run content:check:m2` for the separate milestone roster and deferral check.

## Refresh and validate a shipped change

Run `npm run gen` if you add or rename a constant or change its kind; changing only a value does not normally alter the generated interface. Validate a shipped balance edit and regenerate its review snapshot:

```sh
npm run data:check
npm run content:check:m2
npm run golden:update -- --only ruleset
npm run check:fast
```

Review the diff in [`tests/golden/ruleset-snapshot.json`](../tests/golden/ruleset-snapshot.json). It lists changed rules files by canonical hash and shows constant values in their authored units. Include the old and new values and the reason for each intentional tuning change. `check:fast` fails if the snapshot is stale; schema and reference validation still run against shipped data.

Leave `tests/fixtures/ruleset/`, its `FROZEN.json`, and `tests/fixtures/states/art-calibration.json` unchanged for ordinary balance edits. If mechanics tests intentionally need a new baseline, an authorized content package can run `npm run fixtures:ruleset -- WP-123` (with its actual WP ID), then `npm run fixtures:states`. Do not edit generated snapshots or fixture JSON by hand. An intentional change to a separately protected assertion still needs human approval.

## What isn't supported yet

- **New civilizations:** Not a JSON-only addition today. The plan puts the full roster in [WP-150](../../plan/repo/docs/workpackages/WP-150-ship-the-full-roster-and-victory-data.md), but the shipped manifest has no `civs.json`, the AI profile schema lists six fixed leaders, and the browser setup uses Rome and Korea. A new civilization needs roster and setup support, not just another profile row.
- **Browser patches:** The browser bundles the shipped rules JSON. `--patch` and `--set` only affect a simulator run. To try shipped-data edits in the browser, run `npm run dev` (or rebuild with `npm run build`) and start a fresh game; use the same ruleset for replay comparisons.

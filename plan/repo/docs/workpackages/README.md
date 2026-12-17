# Game development work packages

This is the dispatch index for the Civilization-style browser 4X. Use [index.json](index.json) for the machine-readable DAG and [the project overview](../plan/overview.md) for requirements. The authoritative gameplay contract is the [design rulebook](../design/README.md), subordinate to [decisions](../../../decisions.md) and [canonical rulings](../../../canonical-rulings.md).

## Dispatch

Run `python3 plan/research/_work/wp/check_wp_plan.py` from the checkout root. Read the [status tracker](../progress/STATUS.md) and the [agent setup guide](../plan/devin-setup.md). Complete HC-0, then dispatch a ready package whose explicit prerequisites are merged and whose previous milestone is signed off. One work package = one session = one PR. Use `wp/WP-NNN-slug` (include the suffix on split IDs), at most one package per lane, and stop if any ownership overlaps or a contract is already being edited.

M0 is serial. Use at most three concurrent sessions in M1 and four in M2–M5. A wave is the current frontier of unmerged packages with all prerequisites merged: take the lowest ready ID per idle lane until the cap, checking contract serialization and path conflicts. Recompute after each merge; the tables below are dependencies, not a forced numeric order. M0 includes WP-040–043, added to split shared contracts before any feature work.

The manifest and renderer under `plan/research/_work/wp/` seed this initial catalog. Only rerender before implementation starts: afterward the index carries live status and PRs, so update the index and affected briefs together and rerun the validator.

| Lane | Ownership |
|---|---|
| A | Map and military |
| B | Cities and loyalty |
| C | Empire and diplomacy |
| D | AI |
| E | Rendering and animation |
| F | Interface, input and audio |
| G | Content and assets |
| H | Infrastructure and contracts |

```mermaid
flowchart LR
  M0 --> M1 --> M2 --> M3 --> M4 --> M5
```

## Human checkpoints

| Checkpoint | After | Human action | Budget | Pass |
|---|---|---|---|---|
| HC-0 | before M0 | Provision repository and agents; agree on branch protection, ownership, environment and accepted art licences. | 2 h | Fresh-session scaffold check is repeatable as soon as WP-001 provides it. |
| HC-1 | M0 | Review contract files and dependency boundaries. | 1–2 h | Approved, or blocking design changes captured in ADRs. |
| PT-1 | M1 | Play at least 30 turns, including a save/load. | 2 h with AR-1 | Playable vertical slice; record defects as packages. |
| AR-1 | M1 | Check tiles, units and icons from 0.5× to 2× zoom. | with PT-1 | Readable base art; record defects. |
| PT-2 | M2 | Play 100 turns of the core empire loop. | 3 h | No three consecutive empty turns. |
| PT-3 | M3 | Play against three AIs with world systems enabled. | 4 h | AI stays readable and there are no softlocks. Mission ends manually before victory qualification in M4. |
| PT-4 | M4 | Play each victory route with varied civs and difficulty. | 8 h with AR-2 | Compare results with T150–200 and nightly gates, including F1. |
| AR-2 | M4 | Review every screen and the audio mix. | with PT-4 | No blocking usability or presentation issues. |
| RC | M5 | Test Chrome, Firefox and Safari, old saves, and 1080p and 4K. | 2 h | Release check passes with TEST-950–970 evidence. |

Every package also requires independent review and human approval. Record checkpoint evidence using the format in TEST-950–970. Revisit progress, simulation and escalations weekly.

## M0: Foundation (14 packages)

A fresh clone is buildable, deterministic and ready for feature work.

**Exit gate (HC-1):** Guard and contract tests pass; the human reviews state, registries, fixtures and round order.

| Package | Lane | Depends on | Owned rules |
|---|---|---|---|
| <a id="wp-001"></a>[WP-001: Scaffold the game repository](WP-001-scaffold-the-game-repository.md) | H | — | `ARCH-010..ARCH-070`, `ARCH-160..ARCH-170`, `ARCH-930`, `ARCH-990`, `TEST-010..TEST-030` |
| <a id="wp-002"></a>[WP-002: Enforce repository boundaries and package ownership](WP-002-enforce-repository-boundaries-and-package-ownership.md) | H | [WP-001](#wp-001) | `ARCH-090..ARCH-120`, `ARCH-200`, `ARCH-580`, `TEST-250..TEST-270`, `TEST-910` |
| <a id="wp-003"></a>[WP-003: Build deterministic core utilities](WP-003-build-deterministic-core-utilities.md) | H | [WP-002](#wp-002) | `ARCH-210..ARCH-260`, `ARCH-590..ARCH-600`, `ARCH-630` |
| <a id="wp-004a"></a>[WP-004a: Define shared state and invariants](WP-004a-define-shared-state-and-invariants.md) | H | [WP-003](#wp-003) | `ARCH-280..ARCH-330` |
| <a id="wp-004b"></a>[WP-004b: Define system slice contracts](WP-004b-define-system-slice-contracts.md) | H | [WP-004a](#wp-004a) | `ARCH-270` |
| <a id="wp-040"></a>[WP-040: Define commands and events for core systems](WP-040-define-commands-and-events-for-core-systems.md) | H | [WP-004b](#wp-004b) | `ARCH-340`, `ARCH-380` |
| <a id="wp-041"></a>[WP-041: Complete world and victory command contracts](WP-041-complete-world-and-victory-command-contracts.md) | H | [WP-040](#wp-040) | — |
| <a id="wp-042"></a>[WP-042: Generate and validate system registries](WP-042-generate-and-validate-system-registries.md) | H | [WP-041](#wp-041) | `ARCH-180..ARCH-190`, `ARCH-430`, `ARCH-760` |
| <a id="wp-005"></a>[WP-005: Implement command dispatch and settle composition](WP-005-implement-command-dispatch-and-settle-composition.md) | H | [WP-042](#wp-042) | `ARCH-350..ARCH-370`, `ARCH-390..ARCH-400`, `ARCH-440..ARCH-450`, `ARCH-480`, `ARCH-490`, `ARCH-610` |
| <a id="wp-006"></a>[WP-006: Build the ruleset schema and loader](WP-006-build-the-ruleset-schema-and-loader.md) | H | [WP-005](#wp-005) | `ARCH-730..ARCH-740`, `ARCH-750`, `ARCH-770`, `REG-010..REG-300` |
| <a id="wp-043"></a>[WP-043: Compose effects and enforce content integrity](WP-043-compose-effects-and-enforce-content-integrity.md) | H | [WP-006](#wp-006) | `ARCH-460..ARCH-470`, `ARCH-745`, `REG-400..REG-420` |
| <a id="wp-007"></a>[WP-007: Transcribe the vertical-slice ruleset and strings](WP-007-transcribe-the-vertical-slice-ruleset-and-strings.md) | G | [WP-043](#wp-043) | `ARCH-780` |
| <a id="wp-008"></a>[WP-008: Build deterministic test fixtures and helpers](WP-008-build-deterministic-test-fixtures-and-helpers.md) | H | [WP-007](#wp-007) | `ARCH-940`, `TEST-040`, `TEST-100..TEST-130`, `TEST-150..TEST-230`, `TEST-280..TEST-290` |
| <a id="wp-009"></a>[WP-009: Specify round order and simulation interfaces](WP-009-specify-round-order-and-simulation-interfaces.md) | H | [WP-008](#wp-008) | `ARCH-500`, `ARCH-570`, `ARCH-690`, `TEST-950..TEST-970` |

## M1: Vertical slice (29 packages)

Play a deterministic seeded match on a rendered map.

**Exit gate (PT-1, AR-1):** Production smoke and save/load pass; play 30 turns and review art legibility at 0.5–2× zoom.

| Package | Lane | Depends on | Owned rules |
|---|---|---|---|
| <a id="wp-010"></a>[WP-010: Define tiles and map generation inputs](WP-010-define-tiles-and-map-generation-inputs.md) | A | [WP-009](#wp-009) | `MAP-010..MAP-150`, `TILE-010..TILE-140` |
| <a id="wp-011"></a>[WP-011: Generate playable land and climate](WP-011-generate-playable-land-and-climate.md) | A | [WP-010](#wp-010) | `MAP-200..MAP-500` |
| <a id="wp-012"></a>[WP-012: Place starts and distribute resources](WP-012-place-starts-and-distribute-resources.md) | A | [WP-011](#wp-011) | `MAP-530..MAP-610`, `MAP-700..MAP-790` |
| <a id="wp-013"></a>[WP-013: Track explored tiles and current visibility](WP-013-track-explored-tiles-and-current-visibility.md) | A | [WP-032](#wp-032) | `MAP-910..MAP-990` |
| <a id="wp-014"></a>[WP-014: Build tile yields and movement costs](WP-014-build-tile-yields-and-movement-costs.md) | A | [WP-013](#wp-013) | `TILE-200..TILE-370` |
| <a id="wp-015"></a>[WP-015: Place and stack starting units](WP-015-place-and-stack-starting-units.md) | A | [WP-014](#wp-014) | `UNIT-010..UNIT-100`, `UNIT-120..UNIT-150` |
| <a id="wp-016"></a>[WP-016: Found cities and capitals](WP-016-found-cities-and-capitals.md) | B | [WP-014](#wp-014) | `CITY-010..CITY-130`, `CITY-910..CITY-920` |
| <a id="wp-017"></a>[WP-017: Run production queues and purchases](WP-017-run-production-queues-and-purchases.md) | B | [WP-034](#wp-034) | `CITY-580..CITY-720` |
| <a id="wp-018"></a>[WP-018: Predict and resolve land attacks](WP-018-predict-and-resolve-land-attacks.md) | A | [WP-033](#wp-033) | `UNIT-390..UNIT-620` |
| <a id="wp-019"></a>[WP-019: Choose and advance research](WP-019-choose-and-advance-research.md) | C | [WP-034](#wp-034) | `TECH-100..TECH-360`, `TECH-500..TECH-560`, `TECH-800` |
| <a id="wp-020"></a>[WP-020: Wire setup, dispatch and end-turn blockers](WP-020-wire-setup-dispatch-and-end-turn-blockers.md) | H | [WP-017](#wp-017), [WP-019](#wp-019), [WP-035](#wp-035) | `ARCH-420`, `ARCH-510`, `ARCH-560`, `VIC-010..VIC-130`, `VIC-250..VIC-320` |
| <a id="wp-021"></a>[WP-021: Own the main-thread game controller](WP-021-own-the-main-thread-game-controller.md) | H | [WP-020](#wp-020) | `ARCH-140`, `ARCH-620`, `ARCH-880` |
| <a id="wp-022"></a>[WP-022: Plan bounded early exploration and settling](WP-022-plan-bounded-early-exploration-and-settling.md) | D | [WP-015](#wp-015), [WP-017](#wp-017), [WP-019](#wp-019), [WP-020](#wp-020) | `ARCH-130`, `ARCH-540`, `AI-010..AI-060`, `AI-140..AI-160`, `AI-200..AI-270`, `AI-280..AI-310`, `AI-330` |
| <a id="wp-023"></a>[WP-023: Integrate worker planning and replay checks](WP-023-integrate-worker-planning-and-replay-checks.md) | H | [WP-021](#wp-021), [WP-022](#wp-022) | `ARCH-520..ARCH-530`, `ARCH-550`, `ARCH-650`, `TEST-730` |
| <a id="wp-024"></a>[WP-024: Vendor the base tileset and attribution](WP-024-vendor-the-base-tileset-and-attribution.md) | G | [WP-007](#wp-007) | `ART-010..ART-060`, `ART-500..ART-540` |
| <a id="wp-025"></a>[WP-025: Render the board, units and camera](WP-025-render-the-board-units-and-camera.md) | E | [WP-013](#wp-013), [WP-015](#wp-015), [WP-021](#wp-021), [WP-037](#wp-037) | `ARCH-790..ARCH-820`, `ART-100..ART-140`, `ART-200..ART-290` |
| <a id="wp-026"></a>[WP-026: Build screens, map HUD and input routing](WP-026-build-screens-map-hud-and-input-routing.md) | F | [WP-021](#wp-021), [WP-025](#wp-025) | `ARCH-150`, `ARCH-830`, `ARCH-870`, `UI-010..UI-120`, `UI-180..UI-240`, `UI-860..UI-880` |
| <a id="wp-027"></a>[WP-027: Expose unit selection and combat preview](WP-027-expose-unit-selection-and-combat-preview.md) | F | [WP-026](#wp-026), [WP-035](#wp-035) | `UI-250..UI-350` |
| <a id="wp-027a"></a>[WP-027a: Activate Great People in the browser](WP-027a-activate-great-people-in-the-browser.md) | F | [WP-026](#wp-026), [WP-117](#wp-117) | — |
| <a id="wp-028"></a>[WP-028: Expose cities, production and basic research](WP-028-expose-cities-production-and-basic-research.md) | F | [WP-017](#wp-017), [WP-019](#wp-019), [WP-027](#wp-027) | `UI-360..UI-420`, `UI-450..UI-470`, `UI-750..UI-780` |
| <a id="wp-028a"></a>[WP-028a: Queue world wonders in the browser](WP-028a-queue-world-wonders-in-the-browser.md) | F | [WP-028](#wp-028), [WP-118](#wp-118) | — |
| <a id="wp-029"></a>[WP-029: Persist, reload and inspect games](WP-029-persist-reload-and-inspect-games.md) | H | [WP-023](#wp-023) | `ARCH-660..ARCH-680`, `ARCH-700..ARCH-720`, `VIC-900..VIC-950` |
| <a id="wp-030"></a>[WP-030: Expose setup and save menus](WP-030-expose-setup-and-save-menus.md) | F | [WP-028](#wp-028), [WP-029](#wp-029) | `UI-130..UI-170`, `UI-960..UI-985` |
| <a id="wp-031"></a>[WP-031: Enable vertical-slice browser smoke](WP-031-enable-vertical-slice-browser-smoke.md) | H | [WP-030](#wp-030), [WP-038](#wp-038) | `ARCH-980`, `TEST-770`, `TEST-840`, `TEST-850` |
| <a id="wp-032"></a>[WP-032: Normalize, validate and retry generated maps](WP-032-normalize-validate-and-retry-generated-maps.md) | A | [WP-012](#wp-012) | `MAP-800..MAP-855`, `MAP-880..MAP-900` |
| <a id="wp-033"></a>[WP-033: Find paths and apply movement control](WP-033-find-paths-and-apply-movement-control.md) | A | [WP-015](#wp-015) | `UNIT-160..UNIT-190`, `UNIT-210..UNIT-300` |
| <a id="wp-034"></a>[WP-034: Run citizen assignment, growth and city yields](WP-034-run-citizen-assignment-growth-and-city-yields.md) | B | [WP-016](#wp-016) | `CITY-220..CITY-280`, `CITY-340..CITY-390`, `CITY-530..CITY-570` |
| <a id="wp-035"></a>[WP-035: Resolve city defence, capture triggers and healing](WP-035-resolve-city-defence-capture-triggers-and-healing.md) | A | [WP-016](#wp-016), [WP-018](#wp-018) | `UNIT-630..UNIT-670`, `UNIT-740..UNIT-800` |
| <a id="wp-036"></a>[WP-036: Build and validate the asset pipeline](WP-036-build-and-validate-the-asset-pipeline.md) | H | [WP-024](#wp-024) | `ART-560..ART-610`, `ART-640..ART-670` |
| <a id="wp-037"></a>[WP-037: Produce the first atlas for the renderer](WP-037-produce-the-first-atlas-for-the-renderer.md) | G | [WP-036](#wp-036) | — |
| <a id="wp-038"></a>[WP-038: Calibrate the board and sprite geometry](WP-038-calibrate-the-board-and-sprite-geometry.md) | E | [WP-025](#wp-025) | `ART-700..ART-730` |

## M2: Core empire (50 packages)

Develop cities, technologies, policies and trade on land and sea.

**Exit gate (PT-2):** Play 100 turns with the full empire loop and no three consecutive empty turns.

| Package | Lane | Depends on | Owned rules |
|---|---|---|---|
| <a id="wp-050"></a>[WP-050: Grow and purchase city borders](WP-050-grow-and-purchase-city-borders.md) | B | [WP-016](#wp-016) | `CITY-140..CITY-210` |
| <a id="wp-051"></a>[WP-051: Add housing, specialists and amenities](WP-051-add-housing-specialists-and-amenities.md) | B | [WP-050](#wp-050) | `CITY-300..CITY-330`, `CITY-400..CITY-510` |
| <a id="wp-052"></a>[WP-052: Account for gold, upkeep and bankruptcy](WP-052-account-for-gold-upkeep-and-bankruptcy.md) | B | [WP-051](#wp-051) | `CITY-740..CITY-790` |
| <a id="wp-053"></a>[WP-053: Transcribe empire ruleset data](WP-053-transcribe-empire-ruleset-data.md) | G | [WP-007](#wp-007), [WP-019](#wp-019) | `TECH-010..TECH-050` |
| <a id="wp-053h"></a>[WP-053h: Register policy trees and policies](WP-053h-register-policies.md) | H | [WP-053g](WP-053g-register-village-rewards.md) | — |
| <a id="wp-054"></a>[WP-054: Place districts and lock construction costs](WP-054-place-districts-and-lock-construction-costs.md) | B | [WP-017](#wp-017), [WP-050](#wp-050), [WP-053](#wp-053), [WP-078](#wp-078) | `DIST-010..DIST-310` |
| <a id="wp-055"></a>[WP-055: Build district buildings and projects](WP-055-build-district-buildings-and-projects.md) | B | [WP-051](#wp-051), [WP-072](#wp-072) | `DIST-470..DIST-610` |
| <a id="wp-056"></a>[WP-056: Spend builder charges and place improvements](WP-056-spend-builder-charges-and-place-improvements.md) | A | [WP-014](#wp-014), [WP-053](#wp-053), [WP-054](#wp-054) | `TILE-500..TILE-690` |
| <a id="wp-057"></a>[WP-057: Connect roads and read resource stocks](WP-057-connect-roads-and-read-resource-stocks.md) | A | [WP-073](#wp-073) | `TILE-400..TILE-440`, `TILE-460..TILE-480`, `TILE-800..TILE-950` |
| <a id="wp-058"></a>[WP-058: Enable ships, embarking and harbour access](WP-058-enable-ships-embarking-and-harbour-access.md) | A | [WP-055](#wp-055), [WP-057](#wp-057) | `UNIT-310..UNIT-380` |
| <a id="wp-059"></a>[WP-059: Promote, upgrade and resupply units](WP-059-promote-upgrade-and-resupply-units.md) | A | [WP-057](#wp-057), [WP-058](#wp-058) | `UNIT-810..UNIT-995` |
| <a id="wp-060a"></a>[WP-060a: Record the Steel transition](WP-060a-record-steel-transition.md) | H | [WP-061](#wp-061) | — |
| <a id="wp-060"></a>[WP-060: Resolve walls, bombardment and siege](WP-060-resolve-walls-bombardment-and-siege.md) | A | [WP-018](#wp-018), [WP-055](#wp-055), [WP-058](#wp-058), [WP-060a](#wp-060a) | `UNIT-680..UNIT-735` |
| <a id="wp-061"></a>[WP-061: Award eurekas and complete the tech tree](WP-061-award-eurekas-and-complete-the-tech-tree.md) | C | [WP-019](#wp-019), [WP-053](#wp-053), [WP-055](#wp-055), [WP-057](#wp-057) | `TECH-400..TECH-470`, `TECH-600`, `TECH-700..TECH-720`, `TECH-900..TECH-910` |
| <a id="wp-062"></a>[WP-062: Buy and grant social policies](WP-062-buy-and-grant-social-policies.md) | C | [WP-051](#wp-051), [WP-053](#wp-053), [WP-053h](#wp-053h), [WP-061](#wp-061) | `POL-010..POL-350` |
| <a id="wp-063"></a>[WP-063: Apply policy effects and great-work slots](WP-063-apply-policy-effects-and-great-work-slots.md) | C | [WP-055](#wp-055), [WP-075](#wp-075) | `POL-500..POL-670` |
| <a id="wp-064"></a>[WP-064: Place and spawn barbarian camps](WP-064-place-and-spawn-barbarian-camps.md) | A | [WP-017](#wp-017), [WP-059](#wp-059) | `MAP-860..MAP-870`, `WORLD-010..WORLD-290` |
| <a id="wp-065"></a>[WP-065: Manage trader units and route legality](WP-065-manage-trader-units-and-route-legality.md) | C | [WP-057](#wp-057), [WP-058](#wp-058), [WP-062](#wp-062) | `TRADE-010..TRADE-350` |
| <a id="wp-066"></a>[WP-066: Run trade routes, yields and posts](WP-066-run-trade-routes-yields-and-posts.md) | C | [WP-065](#wp-065) | `TRADE-400..TRADE-680` |
| <a id="wp-067"></a>[WP-067: Expose the technology tree](WP-067-expose-the-technology-tree.md) | F | [WP-028](#wp-028), [WP-061](#wp-061) | `UI-500..UI-510` |
| <a id="wp-067a"></a>[WP-067a: Expose policy trees and culture progress](WP-067a-expose-policy-trees-and-culture-progress.md) | F | [WP-067](#wp-067), [WP-063](#wp-063) | `UI-520` |
| <a id="wp-068"></a>[WP-068: Expose map lenses](WP-068-expose-map-lenses.md) | F | [WP-026](#wp-026), [WP-055](#wp-055), [WP-057](#wp-057), [WP-066](#wp-066), [WP-067a](#wp-067a) | `UI-790..UI-820` |
| <a id="wp-068a"></a>[WP-068a: Explain numbers content and actions](WP-068a-explain-numbers-content-and-actions.md) | F | [WP-068](#wp-068) | `UI-830..UI-840` |
| <a id="wp-068b"></a>[WP-068b: Complete shared UI explanations](WP-068b-complete-shared-ui-explanations.md) | F | [WP-068a](#wp-068a) | `ARCH-860`, `UI-850` |
| <a id="wp-069"></a>[WP-069: Plan district placement and civic economics](WP-069-plan-district-placement-and-civic-economics.md) | D | [WP-022](#wp-022), [WP-074a](#wp-074a), [WP-062](#wp-062) | `AI-340..AI-370`, `AI-420..AI-430` |
| <a id="wp-070"></a>[WP-070: Automate builder, trader and unit upgrades](WP-070-automate-builder-trader-and-unit-upgrades.md) | D | [WP-076](#wp-076), [WP-066](#wp-066), [WP-069](#wp-069), [WP-070a](#wp-070a), [WP-070b](#wp-070b), [WP-070c](#wp-070c), [WP-070e](#wp-070e), [WP-070f](#wp-070f) | `AI-380`, `AI-400..AI-410` |
| <a id="wp-070a"></a>[WP-070a: Evaluate visible tile danger](WP-070a-evaluate-visible-tile-danger.md) | D | [WP-060](#wp-060) | `AI-190` |
| <a id="wp-070b"></a>[WP-070b: Wire end-turn automation and unit orders](WP-070b-wire-end-turn-automation-and-unit-orders.md) | H | [WP-021](#wp-021), [WP-033](#wp-033), [WP-056](#wp-056), [WP-059](#wp-059), [WP-066](#wp-066) | `UNIT-110` |
| <a id="wp-070c"></a>[WP-070c: Register automation scoring constants](WP-070c-register-automation-scoring-constants.md) | H | [WP-053a](#wp-053a), [WP-070b](#wp-070b) | — |
| <a id="wp-070d"></a>[WP-070d: Complete AI unit and policy management](WP-070d-complete-ai-unit-and-policy-management.md) | D | [WP-070](#wp-070) | `AI-390`, `AI-395`, `AI-660..AI-680`, `AI-750` |
| <a id="wp-070e"></a>[WP-070e: Route Traders from viewer knowledge](WP-070e-route-traders-from-viewer-knowledge.md) | D | [WP-066](#wp-066), [WP-070c](#wp-070c), [WP-070a](#wp-070a) | `AI-740` |
| <a id="wp-070f"></a>[WP-070f: Expose read-only Builder score inputs](WP-070f-expose-read-only-builder-score-inputs.md) | D | [WP-059](#wp-059), [WP-061](#wp-061) | — |
| <a id="wp-070g"></a>[WP-070g: Correct automation routing and scoring](WP-070g-correct-automation-routing-and-scoring.md) | D | [WP-070](#wp-070) | — |
| <a id="wp-071a"></a>[WP-071a: Register world-system data contract](WP-071a-register-world-system-data-contract.md) | H | [WP-053](#wp-053) | — |
| <a id="wp-071"></a>[WP-071: Transcribe world-system ruleset data](WP-071-transcribe-world-system-ruleset-data.md) | G | [WP-053](#wp-053), [WP-071a](#wp-071a) | — |
| <a id="wp-072"></a>[WP-072: Compute adjacency and active district effects](WP-072-compute-adjacency-and-active-district-effects.md) | B | [WP-054](#wp-054) | `DIST-330..DIST-440` |
| <a id="wp-073"></a>[WP-073: Remove features and harvest resources](WP-073-remove-features-and-harvest-resources.md) | A | [WP-056](#wp-056) | `TILE-700..TILE-770` |
| <a id="wp-074"></a>[WP-074: Repair and transfer district infrastructure](WP-074-repair-and-transfer-district-infrastructure.md) | B | [WP-055](#wp-055) | `DIST-630..DIST-710`, `DIST-900..DIST-910`, `DIST-970..DIST-980` |
| <a id="wp-074a"></a>[WP-074a: Complete district planning and wonder site lifecycle](WP-074a-complete-district-planning-and-wonder-site-lifecycle.md) | B | [WP-074](#wp-074) | `DIST-720..DIST-730`, `DIST-930..DIST-960`, `DIST-990` |
| <a id="wp-075"></a>[WP-075: Grant free policies and publish policy state](WP-075-grant-free-policies-and-publish-policy-state.md) | C | [WP-062](#wp-062) | `POL-400..POL-430`, `POL-800..POL-830` |
| <a id="wp-076"></a>[WP-076: Run barbarian units and village choices](WP-076-run-barbarian-units-and-village-choices.md) | A | [WP-064](#wp-064) | `WORLD-300..WORLD-560` |
| <a id="wp-077"></a>[WP-077: Expose district management and map placement](WP-077-expose-district-management-and-map-placement.md) | F | [WP-068b](#wp-068b), [WP-074a](#wp-074a), [WP-069](#wp-069), [WP-070c](#wp-070c), [WP-077b](#wp-077b) | `UI-430..UI-440` |
| <a id="wp-077a"></a>[WP-077a: Expose city map placement modes](WP-077a-expose-city-map-placement-modes.md) | F | [WP-077](#wp-077), [WP-070c](#wp-070c), [WP-077b](#wp-077b) | `UI-480..UI-490` |
| <a id="wp-077b"></a>[WP-077b: Expose read-only district selectors](WP-077b-expose-read-only-district-selectors.md) | H | [WP-074a](#wp-074a) | — |
| <a id="wp-078"></a>[WP-078: Clear tile features before placing sites](WP-078-clear-tile-features-before-placing-sites.md) | A | [WP-014](#wp-014), [WP-053](#wp-053) | `TILE-780` |

## M3: World systems (41 packages)

Run all world systems and examine a seeded spectator report.

**Exit gate (PT-3):** Play against three AIs to a manual stopping point; verify useful choices, readable AI and no softlocks. Victory is qualified in M4.

| Package | Lane | Depends on | Owned rules |
|---|---|---|---|
| <a id="wp-100a"></a>[WP-100a: Wire city lifecycle helpers](WP-100a-wire-city-lifecycle-helpers.md) | H | [WP-074a](#wp-074a) | — |
| <a id="wp-100"></a>[WP-100: Resolve capture, razing and liberation](WP-100-resolve-capture-razing-and-liberation.md) | B | [WP-052](#wp-052), [WP-060](#wp-060), [WP-074a](#wp-074a), [WP-100a](#wp-100a) | `CITY-810..CITY-900` |
| <a id="wp-030a"></a>[WP-030a: Resolve captured cities in the browser](WP-030a-resolve-captured-cities-in-the-browser.md) | F | [WP-100](#wp-100), [WP-113a](#wp-113a) | Capture choice portion of UI-970 |
| <a id="wp-101"></a>[WP-101: Place city-states and natural wonders](WP-101-place-city-states-and-natural-wonders.md) | A | [WP-012](#wp-012), [WP-071](#wp-071) | `MAP-630..MAP-690`, `WORLD-600..WORLD-680` |
| <a id="wp-102a"></a>[WP-102a: Snapshot district completion adjacency](WP-102a-snapshot-district-completion-adjacency.md) | H | [WP-054](#wp-054) | — |
| <a id="wp-102b"></a>[WP-102b: Resolve world-era transitions](WP-102b-resolve-world-era-transitions.md) | C | [WP-061](#wp-061), [WP-071](#wp-071) | `ERA-010..ERA-140` |
| <a id="wp-102"></a>[WP-102: Track civilizations, world eras and moments](WP-102-track-civilizations-world-eras-and-moments.md) | C | [WP-061](#wp-061), [WP-064](#wp-064), [WP-066](#wp-066), [WP-071](#wp-071), [WP-102a](#wp-102a), [WP-102b](#wp-102b) | `ERA-200..ERA-290`, `ERA-600` |
| <a id="wp-103"></a>[WP-103: Apply ages and dedications](WP-103-apply-ages-and-dedications.md) | C | [WP-102](#wp-102) | `ERA-300..ERA-580` |
| <a id="wp-104a"></a>[WP-104a: Gate city-state commands](WP-104a-gate-city-state-commands.md) | C | [WP-004a](#wp-004a) | — |
| <a id="wp-104"></a>[WP-104: Create and meet neutral city-states](WP-104-create-and-meet-neutral-city-states.md) | C | [WP-101](#wp-101), [WP-103](#wp-103), [WP-104a](#wp-104a), [WP-115](#wp-115) | `CS-010..CS-220` |
| <a id="wp-105a"></a>[WP-105a: Enable suzerainty and levy contracts](WP-105a-enable-suzerainty-and-levy-contracts.md) | H | [WP-128](#wp-128) | — |
| <a id="wp-105"></a>[WP-105: Resolve suzerainty, quests and levies](WP-105-resolve-suzerainty-quests-and-levies.md) | C | [WP-128](#wp-128), [WP-105a](#wp-105a) | `CS-500..CS-740` |
| <a id="wp-106"></a>[WP-106: Track contact and public attitude](WP-106-track-contact-and-public-attitude.md) | C | [WP-100](#wp-100), [WP-104](#wp-104) | `DIP-010..DIP-150` |
| <a id="wp-107b"></a>[WP-107b: Settle illegal unit positions](WP-107b-settle-illegal-unit-positions.md) | C | [WP-033](#wp-033), [WP-100](#wp-100) | `UNIT-200` |
| <a id="wp-107"></a>[WP-107: Declare wars and manage the war lifecycle](WP-107-declare-wars-and-settle-peace.md) | C | [WP-129](#wp-129), [WP-107b](#wp-107b) | `DIP-280..DIP-390`, `DIP-870..DIP-930` |
| <a id="wp-107a"></a>[WP-107a: Settle peace and deliver deals](WP-107a-settle-peace-and-deliver-deals.md) | C | [WP-109a](#wp-109a) | `DIP-410..DIP-460`, `DIP-680..DIP-700` |
| <a id="wp-108a"></a>[WP-108a: Apply denouncements](WP-108a-apply-denouncements.md) | C | [WP-107a](#wp-107a) | `DIP-480..DIP-500` |
| <a id="wp-108b"></a>[WP-108b: Register alliance contracts](WP-108b-register-alliance-contracts.md) | H | [WP-108a](#wp-108a) | — |
| <a id="wp-108c"></a>[WP-108c: Progress alliances and apply effects](WP-108c-progress-alliances-and-apply-effects.md) | C | [WP-108b](#wp-108b) | `DIP-550..DIP-570` |
| <a id="wp-108"></a>[WP-108: Enforce treaties and handle joint wars](WP-108-enforce-treaties-and-handle-joint-wars.md) | C | [WP-108c](#wp-108c) | `DIP-510..DIP-540`, `DIP-580..DIP-620` |
| <a id="wp-109"></a>[WP-109: Exchange, price and cancel deals](WP-109-exchange-price-and-cancel-deals.md) | C | [WP-108](#wp-108) | `ARCH-410`, `DIP-630`, `DIP-650..DIP-670`, `DIP-710`, `DIP-730..DIP-780` |
| <a id="wp-109a"></a>[WP-109a: Share deal item and resource rules](WP-109a-share-deal-item-and-resource-rules.md) | C | [WP-057](#wp-057), [WP-107](#wp-107) | `TILE-450`, `DIP-640`, `DIP-720` |
| <a id="wp-110"></a>[WP-110: Apply demands and diplomacy gates](WP-110-apply-demands-and-diplomacy-gates.md) | C | [WP-110a](#wp-110a) | `DIP-810..DIP-860`, `DIP-940..DIP-990` |
| <a id="wp-110a"></a>[WP-110a: Register promise and demand contracts](WP-110a-register-promise-and-demand-contracts.md) | H | [WP-109](#wp-109) | — |
| <a id="wp-110b"></a>[WP-110b: Expose diplomacy planner selectors](WP-110b-expose-diplomacy-planner-selectors.md) | H | [WP-110](#wp-110) | — |
| <a id="wp-110c"></a>[WP-110c: Enforce AI war grace from profiles](WP-110c-enforce-ai-war-grace-from-profiles.md) | C | [WP-110](#wp-110), [WP-122a](#wp-122a) | — |
| <a id="wp-111"></a>[WP-111: Complete city-state diplomacy and conquest](WP-111-complete-city-state-diplomacy-and-conquest.md) | C | [WP-105](#wp-105), [WP-110](#wp-110) | `CS-800..CS-960` |
| <a id="wp-111a"></a>[WP-111a: Expose city-state diplomacy queries](WP-111a-expose-city-state-diplomacy-queries.md) | H | [WP-111](#wp-111) | — |
| <a id="wp-111b"></a>[WP-111b: Publish city-state bonus projections](WP-111b-publish-city-state-bonus-projections.md) | H | [WP-111a](#wp-111a) | — |
| <a id="wp-112"></a>[WP-112: Calculate sources of loyalty pressure](WP-112-calculate-sources-of-loyalty-pressure.md) | B | [WP-100](#wp-100), [WP-103](#wp-103), [WP-112a](#wp-112a) | `LOY-010..LOY-260` |
| <a id="wp-112a"></a>[WP-112a: Register loyalty effect kinds](WP-112a-register-loyalty-effect-kinds.md) | H | [WP-111](#wp-111) | Kind schemas and registry |
| <a id="wp-113a"></a>[WP-113a: Expose loyalty forecasts](WP-113a-expose-loyalty-forecasts.md) | H | [WP-130](#wp-130) | — |
| <a id="wp-113"></a>[WP-113: Revolt and rejoin through Free Cities](WP-113-revolt-and-rejoin-through-free-cities.md) | B | [WP-113a](#wp-113a) | `LOY-500..LOY-640`, `LOY-800..LOY-920`; Free City offer portion of UI-970 |
| <a id="wp-114"></a>[WP-114: Accumulate faith and found pantheons](WP-114-accumulate-faith-and-found-pantheons.md) | C | [WP-071](#wp-071), [WP-103](#wp-103), [WP-114a](#wp-114a) | `REL-010..REL-290` |
| <a id="wp-114a"></a>[WP-114a: Register Great Prophet constants](WP-114a-register-great-prophet-constants.md) | H | [WP-071](#wp-071) | — |
| <a id="wp-115"></a>[WP-115: Calculate followers and passive pressure](WP-115-calculate-followers-and-passive-pressure.md) | C | [WP-131](#wp-131), [WP-066](#wp-066), [WP-115b](#wp-115b) | `REL-500`, `REL-520`, `REL-560..REL-595` |
| <a id="wp-115a"></a>[WP-115a: Calculate city followers and majority](WP-115a-calculate-city-followers.md) | C | [WP-114](#wp-114) | `REL-510`, `REL-515`, `REL-530..REL-550` |
| <a id="wp-115b"></a>[WP-115b: Share religion pressure forecast](WP-115b-share-religion-pressure-forecast.md) | C | [WP-115a](#wp-115a), [WP-131](#wp-131) | — |
| <a id="wp-116"></a>[WP-116: Offer great people and accumulate points](WP-116-offer-great-people-and-accumulate-points.md) | C | [WP-103](#wp-103), [WP-114](#wp-114) | `GP-010..GP-250` |
| <a id="wp-117"></a>[WP-117: Activate great people and transfer great works](WP-117-activate-great-people-and-transfer-great-works.md) | C | [WP-063](#wp-063), [WP-117a](#wp-117a), [WP-117b](#wp-117b), [WP-117c](#wp-117c), [WP-117d](#wp-117d), [WP-117e](#wp-117e), [WP-117f](#wp-117f), [WP-133](#wp-133), [WP-134](#wp-134) | `GP-600..GP-720`, `GP-740`, `GP-790`, `GP-870..GP-960` |
| <a id="wp-117a"></a>[WP-117a: Apply Great Person research grants](WP-117a-apply-great-person-research.md) | H | [WP-061](#wp-061) | `GP-730`, `GP-770` |
| <a id="wp-117b"></a>[WP-117b: Apply Great Person range grants](WP-117b-apply-great-person-range-grants.md) | H | [WP-059](#wp-059) | `GP-780` |
| <a id="wp-117c"></a>[WP-117c: Apply Great Person auras](WP-117c-apply-great-person-auras.md) | H | [WP-134](#wp-134) | `GP-850`, `GP-860` |
| <a id="wp-117d"></a>[WP-117d: Apply Great Person legacies](WP-117d-great-person-legacies.md) | H | [WP-134](#wp-134) | `GP-800`, `GP-810` |
| <a id="wp-117e"></a>[WP-117e: Apply Great Person wonder production grants](WP-117e-wonder-production-grants.md) | H | [WP-134](#wp-134) | `GP-760` |
| <a id="wp-117f"></a>[WP-117f: Apply Great Person unit grants](WP-117f-great-person-unit-grants.md) | H | [WP-134](#wp-134) | `GP-750` |
| <a id="wp-117g"></a>[WP-117g: Register Great Person activation refusals](WP-117g-activation-refusal-contract.md) | H | [WP-134](#wp-134) | — |
| <a id="wp-118"></a>[WP-118: Race for world wonders](WP-118-race-for-world-wonders.md) | B | [WP-055](#wp-055), [WP-071](#wp-071), [WP-100](#wp-100), [WP-117e](#wp-117e), [WP-118a](#wp-118a) | `DIST-750..DIST-880` |
| <a id="wp-118a"></a>[WP-118a: Register world wonder effect kinds](WP-118a-register-world-wonder-effect-kinds.md) | H | [WP-071](#wp-071) | — |
| <a id="wp-119"></a>[WP-119: Integrate trade with diplomacy and religion](WP-119-integrate-trade-with-diplomacy-and-religion.md) | C | [WP-110](#wp-110), [WP-133](#wp-133), [WP-119a](#wp-119a) | `TRADE-700..TRADE-830` |
| <a id="wp-119a"></a>[WP-119a: Register trader immunity](WP-119a-register-trader-immunity.md) | H | [WP-133](#wp-133) | — |
| <a id="wp-119b"></a>[WP-119b: Publish browser trade route queries](WP-119b-publish-browser-trade-route-queries.md) | H | [WP-119](#wp-119) | — |
| <a id="wp-119c"></a>[WP-119c: Publish trade route diagnostics](WP-119c-publish-trade-route-diagnostics.md) | H | [WP-119b](#wp-119b) | — |
| <a id="wp-120"></a>[WP-120: Expose relations, deals and diplomatic prompts](WP-120-expose-relations-deals-and-diplomatic-prompts.md) | F | [WP-068b](#wp-068b), [WP-110](#wp-110), [WP-120a](#wp-120a), [WP-120b](#wp-120b), [WP-120c](#wp-120c), [WP-120d](#wp-120d), [WP-120e](#wp-120e), [WP-120f](#wp-120f) | `UI-620..UI-680` |
| <a id="wp-120a"></a>[WP-120a: Prompt for pending proposals](WP-120a-prompt-for-pending-proposals.md) | F | [WP-068b](#wp-068b), [WP-109](#wp-109) | — |
| <a id="wp-120b"></a>[WP-120b: Publish diplomacy screen selectors](WP-120b-publish-diplomacy-screen-selectors.md) | H | [WP-120a](#wp-120a) | — |
| <a id="wp-120c"></a>[WP-120c: Confirm promise-breaking commands](WP-120c-confirm-promise-breaking-commands.md) | F | [WP-120b](#wp-120b) | — |
| <a id="wp-120d"></a>[WP-120d: Forecast diplomacy actions](WP-120d-forecast-diplomacy-actions.md) | H | [WP-120b](#wp-120b) | — |
| <a id="wp-120e"></a>[WP-120e: Edit diplomatic offers](WP-120e-edit-diplomatic-offers.md) | F | [WP-120d](#wp-120d) | — |
| <a id="wp-120f"></a>[WP-120f: Show public diplomacy and treaty actions](WP-120f-show-public-diplomacy-and-treaty-actions.md) | F | [WP-120e](#wp-120e) | — |
| <a id="wp-121"></a>[WP-121: Expose world dashboards and event notices](WP-121-expose-world-dashboards-and-event-notices.md) | F | [WP-077a](#wp-077a), [WP-111a](#wp-111a), [WP-113](#wp-113), [WP-117](#wp-117), [WP-118](#wp-118), [WP-119](#wp-119), [WP-120](#wp-120), [WP-127](#wp-127), [WP-121a](#wp-121a), [WP-121b](#wp-121b), [WP-121c](#wp-121c) | `UI-530..UI-570`, `UI-590`, `UI-690..UI-730` |
| <a id="wp-121a"></a>[WP-121a: Expose dedication picker](WP-121a-expose-dedication-picker.md) | F | [WP-103](#wp-103), [WP-127a](#wp-127a) | Partial rule; see brief |
| <a id="wp-121b"></a>[WP-121b: Expose pantheon picker](WP-121b-expose-pantheon-picker.md) | F | [WP-114](#wp-114) | Partial rule; see brief |
| <a id="wp-121c"></a>[WP-121c: Expose religion picker](WP-121c-expose-religion-picker.md) | F | [WP-131](#wp-131) | Partial rule; see brief |
| <a id="wp-121d"></a>[WP-121d: Expose Missionary and Inquisition actions](WP-121d-expose-missionary-and-inquisition-actions.md) | F | [WP-133](#wp-133) | Partial rules; see brief |
| <a id="wp-121e"></a>[WP-121e: Expose Great Person actions](WP-121e-expose-great-person-actions.md) | F | [WP-134](#wp-134) | Partial rule; see brief |
| <a id="wp-121f"></a>[WP-121f: Expose city-state actions](WP-121f-expose-city-state-actions.md) | F | [WP-111a](#wp-111a) | Partial rule; see brief |
| <a id="wp-121g"></a>[WP-121g: Expose trade route actions](WP-121g-expose-trade-route-actions.md) | F | [WP-119b](#wp-119b) | Partial rule; see brief |
| <a id="wp-121h"></a>[WP-121h: Expose era dashboard and timeline](WP-121h-expose-era-dashboard-and-timeline.md) | F | [WP-121a](#wp-121a), [WP-127b](#wp-127b) | Partial rule; see brief |
| <a id="wp-121i"></a>[WP-121i: Expose Great People dashboard](WP-121i-expose-great-people-dashboard.md) | F | [WP-121e](#wp-121e), [WP-134b](#wp-134b) | Partial rule; see brief |
| <a id="wp-121j"></a>[WP-121j: Expose religion dashboard](WP-121j-expose-religion-dashboard.md) | F | [WP-121b](#wp-121b), [WP-121c](#wp-121c), [WP-121d](#wp-121d), [WP-133b](#wp-133b) | Partial rule; see brief |
| <a id="wp-121k"></a>[WP-121k: Expose trade route diagnostics](WP-121k-expose-trade-route-diagnostics.md) | F | [WP-119c](#wp-119c), [WP-121g](#wp-121g) | Partial rule; see brief |
| <a id="wp-121l"></a>[WP-121l: Expose city-state bonus projections](WP-121l-expose-city-state-bonus-projections.md) | F | [WP-111b](#wp-111b), [WP-121f](#wp-121f) | Partial rule; see brief |
| <a id="wp-121m"></a>[WP-121m: Classify visible notification events](WP-121m-classify-visible-notification-events.md) | F | [WP-119](#wp-119) | Partial rule; see brief |
| <a id="wp-121n"></a>[WP-121n: Deliver notifications and the turn summary](WP-121n-deliver-notifications-and-turn-summary.md) | F | [WP-121m](#wp-121m) | Partial rule; see brief |
| <a id="wp-122"></a>[WP-122: Estimate strength and plan war posture](WP-122-estimate-strength-and-plan-war-posture.md) | D | [WP-070](#wp-070), [WP-110b](#wp-110b), [WP-070a](#wp-070a), [WP-070d](#wp-070d), [WP-122a](#wp-122a), [WP-122b](#wp-122b), [WP-110c](#wp-110c) | `AI-100..AI-130`, `AI-440..AI-480` |
| <a id="wp-122a"></a>[WP-122a: Register AI focus and posture data](WP-122a-register-ai-focus-and-posture-data.md) | H | [WP-070c](#wp-070c) | — |
| <a id="wp-122b"></a>[WP-122b: Project visible strength and threat](WP-122b-project-visible-strength-and-threat.md) | D | [WP-122a](#wp-122a) | `AI-170..AI-180` |
| <a id="wp-123a"></a>[WP-123a](WP-123a-register-operation-planning-contracts.md) | D | [WP-060](#wp-060), [WP-122](#wp-122) | Prerequisite |
| <a id="wp-123b"></a>[WP-123b](WP-123b-simulate-sieges.md) | D | [WP-123a](#wp-123a) | `AI-510` |
| <a id="wp-123c"></a>[WP-123c](WP-123c-plan-land-operations.md) | D | [WP-100](#wp-100), [WP-123b](#wp-123b) | `AI-490..AI-500`, `AI-520..AI-540` |
| <a id="wp-123d"></a>[WP-123d](WP-123d-plan-tactics-and-camp-clearing.md) | D | [WP-123c](#wp-123c) | `AI-550..AI-615` |
| <a id="wp-123e"></a>[WP-123e: Scout remembered siege targets](WP-123e-scout-remembered-siege-targets.md) | D | [WP-123c](#wp-123c) | — |
| <a id="wp-123f"></a>[WP-123f: Defend coasts and size fleets](WP-123f-defend-coasts-and-size-fleets.md) | D | [WP-123d](#wp-123d) | `AI-620..AI-630` |
| <a id="wp-123"></a>[WP-123: Plan operations, tactics and naval landings](WP-123-plan-operations-tactics-and-naval-landings.md) | D | [WP-123d](#wp-123d), [WP-123e](#wp-123e), [WP-123f](#wp-123f) | `AI-640..AI-650` |
| <a id="wp-124"></a>[WP-124: Resolve world-system and diplomacy decisions](WP-124-resolve-world-system-and-diplomacy-decisions.md) | D | [WP-111a](#wp-111a), [WP-113](#wp-113), [WP-117](#wp-117), [WP-118](#wp-118), [WP-119](#wp-119), [WP-123](#wp-123), [WP-124a](#wp-124a), [WP-124b](#wp-124b), [WP-124d](#wp-124d), [WP-124f](#wp-124f), [WP-124g](#wp-124g), [WP-124h](#wp-124h), [WP-124i](#wp-124i), [WP-124j](#wp-124j), [WP-124k](#wp-124k), [WP-124l](#wp-124l) | `AI-320`, `AI-690..AI-730` |
| <a id="wp-124a"></a>[WP-124a: Choose AI dedications](WP-124a-choose-ai-dedications.md) | D | [WP-103](#wp-103), [WP-127a](#wp-127a) | `AI-760` |
| <a id="wp-124b"></a>[WP-124b: Choose AI pantheons](WP-124b-choose-ai-pantheons.md) | D | [WP-114](#wp-114), [WP-124c](#wp-124c) | Partial rule; see brief |
| <a id="wp-124c"></a>[WP-124c: Register pantheon scoring constants](WP-124c-register-pantheon-scoring-constants.md) | H | [WP-070c](#wp-070c) | — |
| <a id="wp-124d"></a>[WP-124d: Choose AI religions](WP-124d-choose-ai-religions.md) | D | [WP-131](#wp-131), [WP-124e](#wp-124e), [WP-115b](#wp-115b), [WP-121c](#wp-121c) | Partial rule; see brief |
| <a id="wp-124e"></a>[WP-124e: Register religion scoring constants](WP-124e-register-religion-scoring-constants.md) | H | [WP-124c](#wp-124c) | — |
| <a id="wp-124f"></a>[WP-124f: Choose city-state production](WP-124f-choose-city-state-production.md) | D | [WP-104](#wp-104) | Partial rule; see brief |
| <a id="wp-124g"></a>[WP-124g: Register world-system AI constants](WP-124g-register-world-system-ai-constants.md) | H | — | — |
| <a id="wp-124h"></a>[WP-124h: Plan Great People decisions](WP-124h-plan-great-people.md) | D | [WP-117](#wp-117), [WP-134](#wp-134), [WP-124g](#wp-124g), [WP-124n](#wp-124n) | `AI-770..AI-790` |
| <a id="wp-124p"></a>[WP-124p: Prioritize loyalty retirement sites](WP-124p-prioritize-loyalty-retirement-sites.md) | D | [WP-124h](#wp-124h) | — |
| <a id="wp-124i"></a>[WP-124i: Plan AI deals and promises](WP-124i-plan-ai-deals-and-promises.md) | D | [WP-119](#wp-119), [WP-124g](#wp-124g), [WP-124o](#wp-124o) | `AI-800`, `AI-820..AI-825` |
| <a id="wp-124j"></a>[WP-124j: Plan AI treaties and peace](WP-124j-plan-ai-treaties-and-peace.md) | D | [WP-123](#wp-123), [WP-124i](#wp-124i), [WP-124m](#wp-124m), [WP-124o](#wp-124o) | `AI-810`, `AI-830..AI-850` |
| <a id="wp-124k"></a>[WP-124k: Plan city-state and Free City decisions](WP-124k-plan-city-state-and-free-city-decisions.md) | D | [WP-111a](#wp-111a), [WP-113](#wp-113), [WP-124f](#wp-124f), [WP-124g](#wp-124g), [WP-124m](#wp-124m) | `AI-860..AI-880` |
| <a id="wp-124l"></a>[WP-124l: Plan barbarian raiders](WP-124l-plan-barbarian-raiders.md) | D | [WP-123](#wp-123), [WP-124g](#wp-124g) | `AI-890..AI-910` |
| <a id="wp-124m"></a>[WP-124m: Register AI difficulty fields](WP-124m-register-ai-difficulty-fields.md) | H | [WP-122a](#wp-122a) | — |
| <a id="wp-124n"></a>[WP-124n: Expose Great Person planning selectors](WP-124n-expose-great-person-planning-selectors.md) | C | [WP-117](#wp-117) | — |
| <a id="wp-124o"></a>[WP-124o: Register AI treaty proposal thresholds](WP-124o-register-ai-treaty-proposal-thresholds.md) | H | — | — |
| <a id="wp-125a"></a>[WP-125a: Register simulation constants](WP-125a-register-simulation-constants.md) | H | — | — |
| <a id="wp-125b"></a>[WP-125b: Drive seeded spectator games](WP-125b-drive-seeded-spectator-games.md) | H | [WP-023](#wp-023), [WP-124](#wp-124), [WP-125a](#wp-125a) | `TEST-410..TEST-430` |
| <a id="wp-125"></a>[WP-125: Run seeded headless spectator games](WP-125-run-seeded-headless-spectator-games.md) | H | [WP-125a](#wp-125a), [WP-125b](#wp-125b) | `ARCH-970`, `TEST-400`, `TEST-440` |
| <a id="wp-126a"></a>[WP-126a: Register balance and mapcheck constants](WP-126a-register-balance-constants.md) | H | — | — |
| <a id="wp-126b"></a>[WP-126b: Check map fairness](WP-126b-check-map-fairness.md) | H | [WP-126a](#wp-126a) | `TEST-750` |
| <a id="wp-126c"></a>[WP-126c: Record simulation observations](WP-126c-record-simulation-observations.md) | H | [WP-125](#wp-125), [WP-126a](#wp-126a) | `TEST-470..TEST-480` |
| <a id="wp-126d"></a>[WP-126d: Tune deterministic map generation](WP-126d-tune-map-generation.md) | H | [WP-126b](#wp-126b) | — |
| <a id="wp-126e"></a>[WP-126e: Report map start bias](WP-126e-report-map-start-bias.md) | H | [WP-126d](#wp-126d) | — |
| <a id="wp-126f"></a>[WP-126f: Sample simulation watch lists](WP-126f-sample-simulation-watch-lists.md) | H | [WP-126e](#wp-126e) | — |
| <a id="wp-126g"></a>[WP-126g: Report simulation event watch lists](WP-126g-report-simulation-event-watch-lists.md) | H | [WP-126f](#wp-126f) | — |
| <a id="wp-126h"></a>[WP-126h: Report content watch lists](WP-126h-report-content-watch-lists.md) | H | [WP-126g](#wp-126g) | — |
| <a id="wp-126i"></a>[WP-126i: Register simulation watch bands](WP-126i-register-watch-bands.md) | H | [WP-126h](#wp-126h) | — |
| <a id="wp-126j"></a>[WP-126j: Measure economic simulation watches](WP-126j-measure-economic-watches.md) | H | [WP-126i](#wp-126i) | — |
| <a id="wp-126k"></a>[WP-126k: Measure capture retention](WP-126k-measure-capture-retention.md) | H | [WP-126j](#wp-126j) | — |
| <a id="wp-126l"></a>[WP-126l: Report additional event watches](WP-126l-report-additional-event-watches.md) | H | [WP-126k](#wp-126k) | — |
| <a id="wp-126m"></a>[WP-126m: Tally round watch counts](WP-126m-tally-round-watch-counts.md) | H | [WP-126l](#wp-126l) | — |
| <a id="wp-126n"></a>[WP-126n: Summarize cohort watches](WP-126n-summarize-cohort-watches.md) | H | [WP-126m](#wp-126m) | — |
| <a id="wp-126o"></a>[WP-126o: Register religion revolt watch band](WP-126o-register-religion-revolt-watch-band.md) | H | [WP-126n](#wp-126n) | — |
| <a id="wp-126p"></a>[WP-126p: Measure religion-tipped revolts](WP-126p-measure-religion-revolts.md) | H | [WP-126o](#wp-126o) | — |
| <a id="wp-126q"></a>[WP-126q: Attribute tile production to sites](WP-126q-attribute-tile-production.md) | H | [WP-126p](#wp-126p) | — |
| <a id="wp-126r"></a>[WP-126r: Compare simulation cohorts](WP-126r-compare-simulation-cohorts.md) | H | [WP-126q](#wp-126q) | [WP-126s](#wp-126s) |
| <a id="wp-126s"></a>[WP-126s: Register remaining watch bands](WP-126s-register-remaining-watch-bands.md) | H | [WP-126r](#wp-126r) | [WP-126t](#wp-126t) |
| <a id="wp-126t"></a>[WP-126t: Report settlement and victory watches](WP-126t-report-settlement-and-victory-watches.md) | H | [WP-126s](#wp-126s) | [WP-126u](#wp-126u) |
| <a id="wp-126u"></a>[WP-126u: Report era and trade watches](WP-126u-report-era-and-trade-watches.md) | H | [WP-126t](#wp-126t) | [WP-126v](#wp-126v), [WP-176](#wp-176) |
| <a id="wp-176"></a>[WP-176: Report war loot and city-state Trader plunders](WP-176-report-war-loot-watches.md) | H | [WP-126u](#wp-126u) | — |
| <a id="wp-126v"></a>[WP-126v: Report construction and repair watches](WP-126v-report-construction-and-repair-watches.md) | H | [WP-126u](#wp-126u) | [WP-126w](#wp-126w) |
| <a id="wp-126w"></a>[WP-126w: Register Missionary watch band](WP-126w-register-missionary-watch-band.md) | H | [WP-126v](#wp-126v) | [WP-126x](#wp-126x) |
| <a id="wp-126x"></a>[WP-126x: Report Missionary flips](WP-126x-report-missionary-flips.md) | H | [WP-126w](#wp-126w) | [WP-126y](#wp-126y) |
| <a id="wp-126y"></a>[WP-126y: Censor improvement pillages](WP-126y-censor-improvement-pillages.md) | H | [WP-126x](#wp-126x) | [WP-126z](#wp-126z) |
| <a id="wp-126z"></a>[WP-126z: Report T60 luxury sources](WP-126z-report-t60-luxury-sources.md) | H | [WP-126y](#wp-126y) | [WP-167](#wp-167) |
| <a id="wp-167"></a>[WP-167: Register policy cohort bands](WP-167-register-policy-cohort-bands.md) | H | [WP-126z](#wp-126z) | [WP-168](#wp-168) |
| <a id="wp-168"></a>[WP-168: Compare culture policy cohorts](WP-168-compare-culture-policy-cohorts.md) | H | [WP-167](#wp-167) | [WP-169](#wp-169) |
| <a id="wp-169"></a>[WP-169: Report Builder and Legalism counts](WP-169-report-builder-and-legalism-counts.md) | H | [WP-168](#wp-168) | [WP-173](#wp-173) |
| <a id="wp-170"></a>[WP-170: Centralize gameplay defaults](WP-170-centralize-gameplay-defaults.md) | G | — | — |
| <a id="wp-171"></a>[WP-171: Check shipped content authoring](WP-171-content-authoring-check.md) | H | [WP-071](#wp-071) | — |
| <a id="wp-172"></a>[WP-172: Separate shipped balance approval from mechanics fixtures](WP-172-separate-balance-snapshot-from-fixtures.md) | H | [WP-008](#wp-008) | — |
| <a id="wp-173"></a>[WP-173: Register policy adoption bands](WP-173-register-policy-adoption-bands.md) | H | [WP-169](#wp-169) | [WP-174](#wp-174) |
| <a id="wp-174"></a>[WP-174: Report policy adoption watches](WP-174-report-policy-adoption-watches.md) | H | [WP-173](#wp-173) | [WP-175](#wp-175) |
| <a id="wp-175"></a>[WP-175: Report war-weariness amenity loss](WP-175-report-war-weariness-amenities.md) | H | [WP-174](#wp-174) | [WP-177](#wp-177) |
| <a id="wp-177"></a>[WP-177: Report religious economy watches](WP-177-report-religious-economy-watches.md) | H | [WP-175](#wp-175) | [WP-178](#wp-178) |
| <a id="wp-178"></a>[WP-178: Report culture and city-state watches](WP-178-report-culture-citystate-watches.md) | H | [WP-177](#wp-177) | [WP-179](#wp-179) |
| <a id="wp-179"></a>[WP-179: Report diplomacy decision provenance](WP-179-report-diplomacy-decisions.md) | H | [WP-178](#wp-178) | [WP-180](#wp-180) |
| <a id="wp-180"></a>[WP-180: Report named eureka fallback and unit supply](WP-180-report-research-and-supply-watches.md) | H | [WP-179](#wp-179) | [WP-181](#wp-181) |
| <a id="wp-181"></a>[WP-181: Report early production and capital wonder probes](WP-181-report-early-production-and-wonder-probes.md) | H | [WP-180](#wp-180) | — |
| <a id="wp-126"></a>[WP-126: Report simulation metrics and map fairness](WP-126-report-simulation-metrics-and-map-fairness.md) | H | [WP-101](#wp-101), [WP-125](#wp-125), [WP-126a](#wp-126a), [WP-126b](#wp-126b), [WP-126c](#wp-126c) | `TEST-450..TEST-460`, `TEST-490`, `TEST-760` |
| <a id="wp-127"></a>[WP-127: Publish era timeline and selectors](WP-127-publish-era-timeline-and-selectors.md) | C | [WP-103](#wp-103), [WP-127a](#wp-127a) | `ERA-610..ERA-730` |
| <a id="wp-127a"></a>[WP-127a: Forecast dedications](WP-127a-forecast-dedications.md) | C | [WP-102](#wp-102) | Partial rule; see brief |
| <a id="wp-127b"></a>[WP-127b: Publish browser era queries](WP-127b-publish-browser-era-queries.md) | H | [WP-127](#wp-127) | — |
| <a id="wp-128"></a>[WP-128: Assign envoys and apply bonus tiers](WP-128-assign-envoys-and-apply-bonus-tiers.md) | C | [WP-104](#wp-104) | `CS-300..CS-420` |
| <a id="wp-129"></a>[WP-129: Account for grievances and warmonger penalties](WP-129-account-for-grievances-and-warmonger-penalties.md) | C | [WP-106](#wp-106) | `DIP-170..DIP-260` |
| <a id="wp-130"></a>[WP-130: Tick loyalty and enforce occupation](WP-130-tick-loyalty-and-enforce-occupation.md) | B | [WP-112](#wp-112) | `LOY-300..LOY-430`, `LOY-700..LOY-710` |
| <a id="wp-131"></a>[WP-131: Found and enhance a religion](WP-131-found-and-enhance-a-religion.md) | C | [WP-114](#wp-114), [WP-115a](#wp-115a) | `REL-300..REL-460` |
| <a id="wp-132"></a>[WP-132: Execute missionary and Inquisition actions](WP-132-execute-missionary-and-inquisition-actions.md) | C | [WP-132a](#wp-132a) | `REL-600..REL-720` |
| <a id="wp-132a"></a>[WP-132a: Register Missionary rules](WP-132a-register-missionary-rules.md) | H | [WP-115](#wp-115) | — |
| <a id="wp-133a"></a>[WP-133a: Register faith purchase and belief contracts](WP-133a-register-faith-purchase-and-belief-contracts.md) | H | [WP-132](#wp-132) | — |
| <a id="wp-133"></a>[WP-133: Buy with faith and apply belief effects](WP-133-buy-with-faith-and-apply-belief-effects.md) | C | [WP-133a](#wp-133a) | `REL-800..REL-990` |
| <a id="wp-133b"></a>[WP-133b: Publish religion dashboard queries](WP-133b-publish-religion-dashboard-queries.md) | H | [WP-133](#wp-133), [WP-134b](#wp-134b) | — |
| <a id="wp-134a"></a>[WP-134a: Register patronage rules](WP-134a-register-patronage-rules.md) | H | [WP-116](#wp-116) | — |
| <a id="wp-134b"></a>[WP-134b: Publish Great People dashboard queries](WP-134b-publish-great-people-dashboard-queries.md) | H | [WP-134](#wp-134) | — |
| <a id="wp-134"></a>[WP-134: Recruit, pass and patronize great people](WP-134-recruit-pass-and-patronize-great-people.md) | C | [WP-134a](#wp-134a), [WP-133](#wp-133) | `GP-300..GP-510` |

## M4: Victory and content (17 packages)

The first M4 bundle uses one branch and PR at the user's request to conserve
GitHub Actions minutes. It is an exception to the one-package/one-PR rule, not
to serial contract changes. A data-only slice may exceed 600 lines only when
it contains pure authored JSON. The approved order is (1) the WP-150
schema/loader/manifest contract, (2) WP-150 roster data, (3) WP-150 English
strings and setup UI, (4) WP-150 unique and project records, (5) WP-151 first
three unique sets, (6) WP-154 elimination, and (7) WP-154 domination and game
end. Each slice keeps its own brief, progress log, and acceptance coverage.
Shared round processing changes, if needed, belong in a serial contract slice.

Finish complete games with the full roster, content and victory routes.

**Exit gate (PT-4, AR-2):** Play one game per victory route, review every screen and audio, and compare T150–200 pacing with the nightly data and ruling F1.

| Package | Lane | Depends on | Owned rules |
|---|---|---|---|
| <a id="wp-150"></a>[WP-150: Ship the full roster and victory data](WP-150-ship-the-full-roster-and-victory-data.md) | G | [WP-071](#wp-071) | `CIV-010..CIV-040`, `CIV-800..CIV-820` |
| <a id="wp-151"></a>[WP-151: Implement Aztec, Korean and Greek uniques](WP-151-implement-aztec-korean-and-greek-uniques.md) | C | [WP-060](#wp-060), [WP-104](#wp-104), [WP-150](#wp-150) | `CIV-100..CIV-420` |
| <a id="wp-152"></a>[WP-152: Implement English, Arabian and Roman uniques](WP-152-implement-english-arabian-and-roman-uniques.md) | C | [WP-115](#wp-115), [WP-119](#wp-119), [WP-151](#wp-151) | `CIV-500..CIV-730` |
| <a id="wp-153"></a>[WP-153: Apply leader personalities and difficulty](WP-153-apply-leader-personalities-and-difficulty.md) | D | [WP-124](#wp-124), [WP-150](#wp-150) | `AI-920..AI-960`, `CIV-900..CIV-990` |
| <a id="wp-154"></a>[WP-154: Resolve elimination and domination victory](WP-154-resolve-elimination-and-domination-victory.md) | C | [WP-100](#wp-100), [WP-110](#wp-110), [WP-150](#wp-150) | `VIC-350..VIC-460`, `VIC-600..VIC-610`, `VIC-700` |
| <a id="wp-155"></a>[WP-155: Complete science and culture projects](WP-155-complete-science-and-culture-projects.md) | C | [WP-063](#wp-063), [WP-118](#wp-118), [WP-154](#wp-154) | `VIC-500..VIC-580`, `POL-700..POL-760` |
| <a id="wp-156"></a>[WP-156: Record victory warnings, score and replay history](WP-156-record-victory-warnings-score-and-replay-history.md) | C | [WP-155](#wp-155) | `VIC-620..VIC-670`, `VIC-710..VIC-880`, `VIC-970..VIC-990` |
| <a id="wp-157"></a>[WP-157: Apply difficulty to simulation and setup](WP-157-apply-difficulty-to-simulation-and-setup.md) | C | [WP-150](#wp-150), [WP-153](#wp-153) | `VIC-150..VIC-210` |
| <a id="wp-158"></a>[WP-158: Present victory progress and game end](WP-158-present-victory-progress-and-game-end.md) | F | [WP-121](#wp-121), [WP-156](#wp-156), [WP-157](#wp-157) | `UI-580`, `UI-950` |
| <a id="wp-159"></a>[WP-159: Ship Civilopedia, lesson and interface text](WP-159-ship-civilopedia-lesson-and-interface-text.md) | G | [WP-150](#wp-150), [WP-158](#wp-158) | — |
| <a id="wp-160"></a>[WP-160: Connect Civilopedia and settings](WP-160-connect-civilopedia-and-settings.md) | F | [WP-158](#wp-158), [WP-159](#wp-159) | `UI-890..UI-940` |
| <a id="wp-161"></a>[WP-161: Run determinism and golden suites](WP-161-run-determinism-and-golden-suites.md) | H | [WP-125](#wp-125), [WP-156](#wp-156), [WP-157](#wp-157) | `ARCH-640`, `ARCH-950`, `ARCH-960`, `TEST-140`, `TEST-300..TEST-340` |
| <a id="wp-162"></a>[WP-162: Enable full-game smoke, nightly and weekly gates](WP-162-enable-full-game-smoke-nightly-and-weekly-gates.md) | H | [WP-126](#wp-126), [WP-156](#wp-156), [WP-157](#wp-157), [WP-161](#wp-161) | `TEST-500..TEST-550`, `TEST-900`, `TEST-920` |
| <a id="wp-163"></a>[WP-163: Qualify complete-game AI behaviours](WP-163-qualify-complete-game-ai-behaviours.md) | D | [WP-123](#wp-123), [WP-153](#wp-153), [WP-162](#wp-162), [WP-166](#wp-166) | `AI-070..AI-090`, `AI-970..AI-990`, `TEST-700..TEST-720` |
| <a id="wp-164"></a>[WP-164: Vendor and ship sound and music](WP-164-vendor-and-ship-sound-and-music.md) | G | [WP-024](#wp-024), [WP-150](#wp-150) | `ART-930..ART-990` |
| <a id="wp-165"></a>[WP-165: Mix game audio and music](WP-165-mix-game-audio-and-music.md) | F | [WP-160](#wp-160), [WP-164](#wp-164) | `ART-850..ART-925` |
| <a id="wp-166"></a>[WP-166: Provide reproducible AI scenario fixtures](WP-166-provide-reproducible-ai-scenario-fixtures.md) | H | [WP-126](#wp-126), [WP-156](#wp-156) | — |

## M5: Polish and release (8 packages)

Qualify art, animation, performance and calibrated balance.

**Exit gate (RC):** Sign off on release browser, save compatibility, rendering and pacing gates; unresolved release blockers stop shipment.

| Package | Lane | Depends on | Owned rules |
|---|---|---|---|
| <a id="wp-190"></a>[WP-190: Produce final palettes and emblem assets](WP-190-produce-final-palettes-and-emblem-assets.md) | G | [WP-036](#wp-036), [WP-164](#wp-164) | `ART-300..ART-470` |
| <a id="wp-191"></a>[WP-191: Qualify the final palette and emblem rendering](WP-191-qualify-the-final-palette-and-emblem-rendering.md) | E | [WP-038](#wp-038), [WP-190](#wp-190) | — |
| <a id="wp-192"></a>[WP-192: Play deterministic map animations](WP-192-play-deterministic-map-animations.md) | E | [WP-023](#wp-023), [WP-025](#wp-025), [WP-191](#wp-191) | `ARCH-840..ARCH-850`, `ART-740..ART-840` |
| <a id="wp-195"></a>[WP-195: Measure performance and release budgets](WP-195-measure-performance-and-release-budgets.md) | H | [WP-161](#wp-161), [WP-165](#wp-165), [WP-192](#wp-192) | `ARCH-890..ARCH-920`, `TEST-800..TEST-830` |
| <a id="wp-196"></a>[WP-196: Review screenshot coverage and update baselines](WP-196-review-screenshot-coverage-and-update-baselines.md) | F | [WP-165](#wp-165), [WP-192](#wp-192) | `UI-990`, `TEST-860..TEST-880` |
| <a id="wp-197"></a>[WP-197: Tune upkeep and technology pacing](WP-197-tune-upkeep-and-technology-pacing.md) | G | [WP-162](#wp-162), [WP-163](#wp-163) | `TEST-600..TEST-640`, `TEST-680..TEST-695` |
| <a id="wp-198"></a>[WP-198: Tune policy and Utopia pacing](WP-198-tune-policy-and-utopia-pacing.md) | G | [WP-197](#wp-197) | `TEST-650..TEST-660` |
| <a id="wp-199"></a>[WP-199: Tune space projects and verify convergence](WP-199-tune-space-projects-and-verify-convergence.md) | G | [WP-198](#wp-198) | `TEST-670` |

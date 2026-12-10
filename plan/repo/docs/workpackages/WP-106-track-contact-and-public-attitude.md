# WP-106: Track contact and public attitude

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-100](WP-100-resolve-capture-razing-and-liberation.md), [WP-104](WP-104-create-and-meet-neutral-city-states.md) |
| Unblocks | [WP-129](WP-129-account-for-grievances-and-warmonger-penalties.md) |
| Human checkpoint | PT-3 |
| Owned rules | `DIP-010..DIP-150` |

## Scope and deliverables

Meet another seat, verify ordered visible reasons and never reveal an unmet party.

- **Owns in the game repo:** `src/rules/diplomacy/**/!(slice|commands|events).ts`, `src/rules/movement/selectors.ts`, `data/rules/constants/dip.json`, generated registry and constants, frozen ruleset and art-calibration fixtures, `tests/unit/rules/diplomacy/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-106-track-contact-and-public-attitude.test.ts`, `docs/progress/log/WP-106.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/diplomacy.md](../design/diplomacy.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Parties, contact and status

Canonical input: [diplomacy.md](../design/diplomacy.md#21-parties-contact-and-status).

- **DIP-010** **Parties.** Diplomacy runs between living majors. City-states have a `Pair` with every major (`met`, war or peace, peace treaty) and nothing else (CS-840). `faction.barbarian` and `faction.free_city` have no pairs and are at war with everyone (UNIT-460).
- **DIP-020** **State.** `state.diplomacy` (ARCH 3.6, changes in table 3.13): one `Pair` per unordered pair of majors and per major–city-state pair, none between two city-states, created at game creation with `met = null`, `status = 'peace'`, every other field null or empty; one `View` per ordered pair of majors ("how `from` regards `to`"); pending `proposals`; active `deals`. A pair is identified by its numeric CivIds `(a, b)` with `a < b`; every iteration over pairs runs in ascending numeric `(a, b)` order and over views in ascending numeric `(from, to)` order, never in `PairKey` or `DirKey` string order.
- **DIP-025** **Cooldowns.** `View(from→to).cooldowns` holds only the keys below, each set to the first turn on which the action is valid again; a command issued while `turn` is below its key's value is refused `ERR_DIP_COOLDOWN`. Step 20 deletes keys whose value is `<= turn + 1` (DIP-900 (8)).
- **DIP-030** **First contact.** After the visibility refresh at the end of every command and round step (MAP-970), every pair of living majors A < B with `met = null` is met if a tile owned by B, holding a B unit or a B City Center is in A's visible set (MAP-940), or the same with A and B swapped: `met = turn`, `CivsMet {a: A, b: B}`. Contact is permanent. On `CityStateMet` (CS-200) the pair's `met` is set to `turn` if null.
- **DIP-040** **Before contact** no action of this document is valid between the two (`ERR_DIP_NOT_MET`); they do not count each other for catch-up (TECH-210). Units cannot enter an unmet major's territory (UNIT-190).
- **DIP-050** **Status.** A pair is at `war` or `peace`. A pair of majors may also hold the symmetric treaties **friendship**, **defensive pact** and **alliance** (2.9), a **peace treaty** (`peaceTreatyUntil`), and per direction the flags **denounced** (`View.denounced`) and **open borders** (`View.openBorders`: `from` grants `to` passage).
- **DIP-060** **Predicates** (selectors): `atWar`; `allied` (`alliance` not null); `friends` (friendship or allied); `pact` (defensive pact or allied); `hasTreaty` (friends or pact); `denouncedEither` (an active denunciation either way); `grantsPassage(owner, mover)` (`View(owner→mover).openBorders` or allied; read by UNIT-190 and REL-670).
- **DIP-070** **Relationship label** of B shown to A, first match: "At war"; "Allied (level n)"; "Declared friends"; "Denounced" (with direction); B's attitude band toward A when B is AI-controlled and A is the human; "At peace". Peace treaties and pacts are badges with turns left.
- **DIP-080** **Three majors.** While fewer than 3 majors live, defensive pacts and joint wars are refused (`ERR_DIP_FEW_MAJORS`) and hidden.

### 2.2 Attitude

Canonical input: [diplomacy.md](../design/diplomacy.md#22-attitude).

- **DIP-100** **Attitude** of A toward B is `clamp(sum of shown(m), -100, 100)` over A's modifiers toward B, `shown(m) = trunc(value / 10)` (tenths truncated toward zero), so displayed lines add up to the total. The band (table 3.1) uses the clamped total. It is computed for every view and displayed or used in decisions only when `from` is AI-controlled.
- **DIP-110** **Kinds** (table 3.2). A **live** modifier is computed from the current state and never stored. An **event** modifier is stored in `View(from→to).modifiers` as `{key, value, decayPerTurn, expires, since}` when its trigger fires.
- **DIP-120** **Stack rules** for applying amount x: `add`: the entry's value becomes value + x with its magnitude limited to the cap (a new entry if none); `refresh`: replaces any entry of that key; `instance`: always a new entry, the key's summed `shown` clamped to its cap and displayed as one line with a count. `since = turn`; `expires = turn + expiryTurns` or null; `decayPerTurn` is copied from the key's `AttitudeModifierDef` (table 3.13). Applying to a view whose `from` is AI-controlled emits `AttitudeModifierApplied {from, to, key, value}`.
- **DIP-130** **Decay** (step 20): every entry with `turn >= since + holdTurns` (`holdTurns` from its `AttitudeModifierDef`) moves toward 0 by `decayPerTurn`, never past it; an entry at 0, or with `expires <= turn + 1`, is removed. `decayPerTurn` is a whole number of tenths.
- **DIP-140** **Personality.** `attitude.betrayed_us` is scaled by the viewer leader's `LeaderDef.aiPersonality.loyalty` and the warmonger term by its `LeaderDef.warmongerHate` (table 3.11; floor, in tenths). No other personality effect touches attitude.
- **DIP-150** **History.** Step 20 appends each view's attitude to `attitudeHistory`, keeping `ATTITUDE_HISTORY_TURNS` values.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-106-AC1 — Package outcome.** Meet another seat, verify ordered visible reasons and never reveal an unmet party.
2. **WP-106-AC2 — `DIP-010`, `DIP-020`, `DIP-025`, `DIP-030`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Demand (DIP-850, DIP-860, DIP-025). H power 260, A power 100, A treasury 200: H's demand of 50 gold (`floor(200 x 25 / 100)`) on T80 is valid and accepted (260 >= 250%); 51 gold is refused `ERR_DIP_ITEM_UNAVAILABLE`. With H power 220 instead, the 50-gold demand is valid (>= 200%) and rejected `DIP_REJECT_STRENGTH` (< 250%). Either way A applies made demands -10 and `View(H→A).cooldowns['demand'] = 110`: a demand on T109 is refused `ERR_DIP_COOLDOWN`, on T110 it is valid.
3. **WP-106-AC3 — `DIP-040`, `DIP-050`, `DIP-060`, `DIP-070`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-106-AC4 — `DIP-080`, `DIP-100`, `DIP-110`, `DIP-120`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Attitude sum (DIP-100, DIP-130). Given A met H on T10, at peace, mutual open borders, one route between them, a trade deal (origin `trade`) with gold per turn running, A's agenda disliking H, and H founding a city 4 tiles from an A city on T40, when A's attitude is read on T47, then: peace +7, open borders +6, trade routes +2, trading partners +3, agenda -6, settled near -2 (-3.0 after 7 decays of 0.1 is -2.3), total +10, Neutral.
5. **WP-106-AC5 — `DIP-130`, `DIP-140`, `DIP-150`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-106-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- The demand-command portion of AC2 is `deferred-to-WP-110`; WP-106 covers the cooldown record lifecycle and WP-110 exercises setting and enforcing a demand cooldown through commands. WP-110 depends on WP-106 transitively via WP-129, WP-107, WP-108 and WP-109.
- The attitude breakdown incorporates event and live reasons as their owner packages land. Agenda evaluation is `deferred-to-WP-153`, grievances/warmonger to WP-129, troop massing to WP-107, and the close-to-victory signal to WP-110. DIP-080's treaty/joint-war command gate and browser hiding are exercised by WP-108 and WP-120 respectively.
- WP-070g and WP-102 acceptance fixtures account for activated first contact without changing their assertions.

- Run `npm run test:acceptance -- -t WP-106` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-106.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.

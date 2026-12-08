# WP-153: Apply leader personalities and difficulty

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-150](WP-150-ship-the-full-roster-and-victory-data.md) |
| Unblocks | [WP-157](WP-157-apply-difficulty-to-simulation-and-setup.md), [WP-163](WP-163-qualify-complete-game-ai-behaviours.md) |
| Human checkpoint | PT-4 |
| Owned rules | `AI-920..AI-960`, `CIV-900..CIV-990` |

## Scope and deliverables

Compare all four difficulty rows and all leader biases; validate debug overlays are gated and personality does not leak hidden state.

- **Owns in the game repo:** `src/ai/**`, `tests/unit/ai/**`, `tests/acceptance/wp-153-apply-leader-personalities-and-difficulty.test.ts`, `docs/progress/log/WP-153.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ai.md](../design/ai.md), [docs/design/civilizations.md](../design/civilizations.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.24 Difficulty

Canonical input: [ai.md](../design/ai.md#224-difficulty).

- **AI-920** Bonuses are victory-flow.md's (ruling B5; table 3.4, VIC-110 to VIC-160; table 3.19 below). Logic is identical on every level except AI-850 (`victoryDenialMax`), AI-870 (`aiEnvoyKeep`), AI-930 (`aiTopChoices`) and AI-940 (`ratioHumanDivisorPct`); table 3.12 reads `aiWarMotivation`.
- **AI-930** **Top choices.** With the difficulty's `aiTopChoices` = n above 1 (victory-flow.md table 3.4), production picks uniformly among the n best jittered utilities (`int(rng, 0, min(n, candidates) - 1)`, ranks from best).
- **AI-940** Against the human, table 3.12's power ratio is divided by `difficultyRow(state, ctx).ratioHumanDivisorPct / 100` (victory-flow.md table 3.4), so AI yield bonuses do not also make the AI more warlike.

### 2.25 Debug overlays

Canonical input: [ai.md](../design/ai.md#225-debug-overlays).

- **AI-950** With `debug` on (ARCH-140 `init`), `ai/debug.ts` returns an `AIDebugInfo` with every batch: the table 3.20 layers for the civilization planned and the refused-command log. Production builds never compute it.
- **AI-960** The debug panel (`client/debug`) shows each layer as a map overlay or side panel for any AI civilization; it never changes the state.

### 2.10 AI personality and agendas

Canonical input: [civilizations.md](../design/civilizations.md#210-ai-personality-and-agendas).

- **CIV-900** **Personality:** `LeaderDef.aiPersonality` holds five integer percentages from `PERSONALITY_MIN` to `PERSONALITY_MAX`: `expansion`, `aggression`, `science`, `builder`, `loyalty` (table 3.2), the multipliers of `ai.md` research 3.1 (100 = x1.00). Table 3.2 is the only source of every leader value in this section; ai.md table 3.2 cites it. ai.md specifies where `expansion`, `aggression`, `science` and `builder` apply (AI-100 jitters and stores them); diplomacy.md reads only `loyalty` (DIP-140, `attitude.betrayed_us`).
- **CIV-910** **Temperament:** `warmongerHate` (integer percent from 50 to 150, the multiplier on DIP-250's warmonger term) and `greed` (integer percent from 0 to 15, the deal margin of DIP-740) are read by diplomacy.md table 3.11 under these names (`diplomacy.md` research 3.9).
- **CIV-915** **AI weights:** `religionWeight` is an integer in tenths (5 low, 10 medium, 20 high; ai.md uses `religionWeight / 10` wherever its rules and tables write `religionWeight`, for example AI-140 and AI-710), and `cityTarget` is the number of cities at or above which ai.md scales Settler value by `CITY_TARGET_OVER_PCT` (ai.md table 3.2 text).
- **CIV-920** **Victory focus:** `focusPref {domination, science, culture}` (integer scores) is ai.md AI-110's `FOCUS_PREF`: the turn-1 choice takes the highest `FOCUS_PREF + int(rng, 0, FOCUS_JITTER)` and the 20-turn review uses it as its base term (ai.md table 3.5). A leader's **preferred** focus, shown to the player (section 7), is its highest `focusPref`; table 3.2 has no ties.
- **CIV-930** **Policy order:** four trees, ranked 4 to 1 by culture-policies.md's AI hook (ai.md table 3.2's "Trees in order" cites this column).
- **CIV-940** **Agenda:** for an AI major X and a major Y it has met, `agendaStance(state, ctx, X, Y)` in `rules/diplomacy` returns `liked`, `disliked` or `neutral` with a reason key and parameters, by X's leader's test in table 3.9, computed live.
- **CIV-950** diplomacy.md applies one attitude modifier of X toward Y (`attitude.agenda`, diplomacy.md table 3.11), whose value is this document's constant: `AGENDA_LIKED_ATTITUDE` when liked, `AGENDA_DISLIKED_ATTITUDE` when disliked, none when neutral; no decay. A human-controlled major has no attitude, so its leader's agenda is unused (it applies under debug `autoplay`).
- **CIV-960** Agenda tests use only facts the player can see: luxury inventories (deal screen), techs known (victory screen, ruling A16), suzerains and envoys (city-states screen), trade routes with that civilization, state religion (religion lens) and city counts.
- **CIV-970** **Personality words** (leader screen, setup card, Civilopedia) are computed from `LeaderDef.aiPersonality`, never from ai.md's jittered `pers.*` values: below `PERSONALITY_WORD_LOW` "Low" (`UI_PERS_LOW`), from `PERSONALITY_WORD_LOW` to `PERSONALITY_WORD_HIGH` "Moderate" (`UI_PERS_MODERATE`), above `PERSONALITY_WORD_HIGH` "High" (`UI_PERS_HIGH`). This is the only personality-word rule; ai.md AI-100 cites it.
- **CIV-980** **Leader messages.** The line of a ui-ux.md UI-680 leader message is the key `LEADER_MSG_<L>_<E>` of table 3.15. `<L>` is the speaking major's leader ID (`Civ.leader`, CIV-030) without `ldr.`, in upper case, as in table 3.11's `LDR_<X>_` keys (`ldr.montezuma` gives `MONTEZUMA`); `<E>` and the speaker come from table 3.15's event table. Only an AI-controlled major speaks: a speaker that is a city-state, the Free Cities, the barbarians or the human has no line, so UI-680 shows no message for it. An event with several speakers gives one message per speaker, in ascending CivId. The line never depends on attitude, agenda stance or how often the event has happened.
- **CIV-990** **Message text.** Each of table 3.15's 30 lines is English text of at most 25 words (separated by spaces) with no placeholder, so its key takes no parameters. The keys derive from leader IDs and event keys, like REG-050's content keys (ARCH-780); ui-ux.md table 3.18 reserves the prefix `LEADER_MSG_`, and the strings live in `data/i18n/en` (ARCH-780). A `FIRST_CONTACT` message also shows, below the line, the speaker's `LDR_<L>_AGENDA_NAME` (table 3.2) and `LDR_<L>_AGENDA_DESC` (table 3.11b); this is UI-680's "with agenda".

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-153-AC1 — Package outcome.** Compare all four difficulty rows and all leader biases; validate debug overlays are gated and personality does not leak hidden state.
2. **WP-153-AC2 — `AI-920`, `AI-930`, `AI-940`, `AI-950`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Top choices (AI-930). Given Chieftain (`aiTopChoices` 3) and jittered utilities Library 0.9, Warrior 0.8, Builder 0.7, when the generator draws 2, then the Builder is queued, and the same seed repeats it; on Prince the Library is queued with no draw.
3. **WP-153-AC3 — `AI-960`, `CIV-900`, `CIV-910`, `CIV-915`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-153-AC4 — `CIV-920`, `CIV-930`, `CIV-940`, `CIV-950`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-153-AC5 — `CIV-960`, `CIV-970`, `CIV-980`, `CIV-990`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-153-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-153` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-153.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.

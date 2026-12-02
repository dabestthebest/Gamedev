### 3.15 Leader messages (`LEADER_MSG_<L>_<E>`; CIV-980, CIV-990)

**Events and speakers.** ui-ux.md UI-680 decides when a leader message opens; this table says which leader's line it carries. Event fields are architecture.md's events table.

| `<E>` | Event | Speaker |
|---|---|---|
| `FIRST_CONTACT` | `CivsMet {a, b}` (DIP-030) with the human as `a` or `b` | the other of `a` and `b` |
| `WAR_DECLARED` | `WarDeclared` (DIP-300) with `target` the human | `aggressor` |
| | `WarDeclared` with `aggressor` the human | each major in `joined` (the DIP-320 automatic joins, each at war with the human), ascending CivId |
| `DENOUNCED` | `Denounced {by, target}` (DIP-490) with `target` the human | `by` |
| `PROMISE_BROKEN` | `PromiseBroken {by, to, promise}` (DIP-830) with `by` the human | `to` (the asker) |
| `TROOPS_MASSING` | `TroopsMassing {by, target}` (DIP-920) with `target` the human | `by` |

A `PromiseBroken` whose `to` is the human has no speaker: an AI keeps every promise it makes (ai.md AI-825), and none of these lines is written for that case. The target of the human's own declaration speaks no line.

**Lines** (English values; at most 25 words, no placeholders, CIV-990):

| Key | English text |
|---|---|

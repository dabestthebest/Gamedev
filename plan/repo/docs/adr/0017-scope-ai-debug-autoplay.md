# ADR 0017: Scope AI debugging and autoplay to the planning batch

Status: accepted for WP-153 slice 2.

Dev and e2e hosts with `?debug=1` request diagnostics at worker initialization. Both hosts collect them on the planning copy and keep them separate from commands, hashes, and saves. The board keeps its existing fog even when displaying another civilization's annotated tiles.

Autoplay delegates the current human seat for one planning batch at a time. The seat-scoped rules-context capability authorizes the planner's memory write on its copy and during hash-checked batch application; it is never part of human dispatch, `GameState`, or saves. Command logs record completed autoplay rounds with their position and resulting hash; replay plans those rounds using the same controller path. Doing this in the host avoids a save migration or a temporary swap of human and AI identities.

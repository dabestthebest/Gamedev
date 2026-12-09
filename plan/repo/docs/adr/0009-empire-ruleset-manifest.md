# ADR 0009: Empire ruleset manifest

Register `constants/tile.json` in the ruleset manifest so the loader and generator discover the road constants. Existing category order and the manifest format stay unchanged.

Under ARCH-170, WP-053a owns the manifest edit and the tile constants file, and regenerates the affected outputs in the same change. The loader does not accept missing source files. WP-053 follows with the roster expansion and its own fixture refresh. Exact path ownership never exempts content packages from the contract guard.

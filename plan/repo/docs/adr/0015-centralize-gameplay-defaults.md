# ADR 0015: Centralize gameplay defaults

WP-170 adds `constants/world.json` to the manifest as `WORLD`. Rewards use amounts in tenths once loaded; rules and AI share the camp reward quote. The public rules facade exposes the read-only camp and unit production quotes so the AI can use the same calculations as the rules.

The Trader record's `cost` is the only base production price. `TRADE.TRADER_COST_STEP` remains an amount; patch `units.json` instead of the removed `TRADE.TRADER_BASE_COST` to tune the base. The newly authored village and pillage valuation weights live in `AIREWARDS`. No shipped numeric defaults change.

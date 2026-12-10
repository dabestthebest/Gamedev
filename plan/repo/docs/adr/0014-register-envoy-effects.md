# ADR 0014: Register envoy effects

WP-128a activates the existing `influence.pct` and `yield.perCityState` schemas with deterministic appliers. Influence uses floor after percentage aggregation; city-state yield amounts are already in tenths. It also adds `grant {what: 'envoys', count}` with a positive unscaled integer count. WP-128 consumes the appliers and grant; unrelated deferred grants retain their owners.

`influence.flat` accepts whole points and converts them to tenths when applied. `city.producing` checks the first queue item's CITY-610 class.

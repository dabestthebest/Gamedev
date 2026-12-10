# ADR 0013: Register world-system data contract

WP-071a registers religion labels, the city-state registry, and standalone Era and Trade constants under ARCH-170. The loader preserves the three maps from city-states.json, and indexes named city-state and quest rows through the existing record lookup. A group key must match its record ID; a city's kind must exist, and all schema-tagged ID references must resolve.

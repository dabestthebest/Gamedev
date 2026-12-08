# Package log format

Write one `WP-NNN.md` per package. Update it when handing off, not just at merge.

1. **Progress:** date, branch/PR, package status and implemented criteria.
2. **Surprises:** reproducible finding, fixture seed or screenshot, and consequence.
3. **Decision log:** decision, alternatives, rationale and applicable rule/ADR.
4. **Deviations / Not done:** exact omitted scope, affected package IDs, and `NEEDS HUMAN` items. Write “None” if there are none.
5. **Outcomes:** verification commands and results, screenshot references, supplied interfaces and fixtures, review outcome, and what dependent packages can now consume.

Do not duplicate the shared [status page](../STATUS.md) or edit another package's log.

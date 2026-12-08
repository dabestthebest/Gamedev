# Review a game work package

1. Compare the diff to the specific brief and index. Check dependency gates, owned paths, budget, new shared contracts and unchanged unrelated behaviour.
2. Trace every acceptance criterion to a meaningful test with its WP, rule and scenario IDs. Verify fixtures, numbers, event order, failed-command atomicity and privacy of unseen information where applicable. Return findings with file, evidence and criterion; do not just restate CI status.
3. Check that shared/generated files follow architecture and ADR-0008, that no protected tests or goldens changed without approval, and that no tests are skipped, weakened or made to pass by hard-coding fixture results.
4. Compare saved screenshot evidence to the requested states, including focus, accessibility and reduced motion where relevant. Distinguish tests actually run from unavailable checks.
5. Require a package log, listed deviations, a review without open bugs and human approval before merge. Escalate specification conflicts or scope changes rather than approving them silently.

CI runs the standalone single-package `guard` job only for pull requests whose head branch matches `wp/WP-*`. Other branches skip that job; the `game` job still runs the guard's acceptance tests.

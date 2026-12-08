# Agent setup and dispatch

The checkout is the planning repository. Paths in a brief's **Owns** field are relative to the future game repository root (the contents of `plan/repo/`), not the checkout root. Keep `plan/decisions.md` and `plan/canonical-rulings.md` available to builders as reference material if the game repo is provisioned separately; do not transplant research scratch files into the game.

## HC-0: human setup

1. Connect the coding agent to the intended game repository. Install the staged agent instructions, plan docs, skills and PR templates at its root before dispatch. Turn off automatic child-session approval; assign one package per session.
2. Protect `main`: linear history, required checks that exist for the current milestone, squash merge, and one human approval. Adopt the ownership rules from ARCH Table 3.3 and ADR-0008, including human review of workflow and shared-contract changes. The foundation packages add CI and guard implementation; do not mark their checks as passing before they exist.
3. Use the Node version from architecture Table 2.1 and the scaffold's `.nvmrc`, use `npm ci` once WP-001 lands, and provision Playwright's Chromium runtime when e2e starts. Save the setup commands in the agent environment blueprint after confirming a fresh session. Test `npm run check:fast` as soon as the scaffold supports it.
4. Confirm art pack and licence choices against ART and ADR-0007. Record prerequisite or access issues in [status](../progress/STATUS.md); never improvise a substitute in an implementation session.

## Dispatch and review

- Read [the catalog](../workpackages/README.md) and [status](../progress/STATUS.md). Confirm the previous gate and all dependencies are merged. Pick the next ready package whose lane is idle and owned paths do not overlap any active package. M0 is serial, M1 allows three sessions, M2–M5 four. Run at most one contract session at once.
- Branch `wp/WP-NNN-slug` from current main; title the PR `WP-NNN: title`. Confirm the brief and current scope, then pass the exact prompt below.
- Give a second agent the [review checklist](../../REVIEW.md); the human approves. Record the actual PR and outcome, and recompute eligibility after every merge. Escalate repeated failures or contract changes as `NEEDS HUMAN: reason`; do not weaken the gate to get unstuck.
- Track wall time, active session usage, restarts, reviewer time, changed implementation lines and rework for the first five packages. Use measured cost and variance to size subsequent waves; do not treat old research estimates as current pricing.

## Session prompt

```text
Implement <WP-NNN>: <title> in the game repository.
Read AGENTS.md, docs/progress/STATUS.md, docs/workpackages/<WP-NNN>-<slug>.md and its linked specifications.
Confirm dependencies are merged and cite your allowed paths and criterion IDs before changing code.
Implement only this brief. Add acceptance tests named by criterion and rule/scenario IDs. Do not change protected tests, goldens, or contracts without approval.
Run the checks in the brief, attach relevant screenshots, log deviations and handoff evidence, and return a review-ready PR or NEEDS HUMAN with the exact blocker.
```

For Claude Code or compatible agents, keep the same prompt and review rules. `CLAUDE.md` points at the shared `AGENTS.md`; expose the skills from `.agents/skills/` using the agent's supported discovery mechanism. The package and rule ownership do not change with the agent.

export const meta = {
  name: 'civ-plan-work-packages',
  description: 'Cut the design specification into pull-request-sized work packages for a cloud coding agent, write the in-repo agent files, then dry-run and fix',
  phases: [
    { title: 'Plan', detail: 'work-package index (DAG, lanes, milestones, rule coverage)' },
    { title: 'Index check', detail: 'coverage of every rule ID, DAG and ownership checks' },
    { title: 'Write WPs', detail: 'one writer per batch of about 6 work packages' },
    { title: 'Review WPs', detail: 'reviewer then fixer per batch' },
    { title: 'Repo files', detail: 'AGENTS.md, REVIEW.md, PR template, overview, status, skills, Devin setup' },
    { title: 'Dry run', detail: 'agents play the builder on sample work packages; completeness critic' },
    { title: 'Final fixes', detail: 'one fixer per file with dry-run findings' },
  ],
}

const P = '/home/dabest/gamedev/plan'
const R = P + '/research'
const REPO = P + '/repo'
const DOCS = REPO + '/docs'
const D = DOCS + '/design'
const WPD = DOCS + '/workpackages'
const ARCH = DOCS + '/architecture.md'
const RULE_INDEX_MD = R + '/_work/wp/rule-index.md'
const RULE_INDEX_JSON = R + '/_work/wp/rule-index.json'
const AW = R + '/agent-workflow.md'

const CONTEXT = [
  '## Project',
  'A compact Civilization VI-style 4X browser game (one human against one to three AI civilizations, hex map, about 200 turns, six eras, 40 technologies) will be built by a cloud coding agent (Devin or similar), one pull-request-sized work package (WP) per session, in TypeScript (Vite, PixiJS, Preact). The plan is in ' + P + '. Files destined for the game repository are in ' + REPO + ' (copied to the repository root by a human). The rulebook is ' + D + ' (system design documents with rule IDs such as CITY-140) plus ' + ARCH + ' (code architecture, ARCH rule IDs, module DAG, lanes A to H, hot-spot contract files, commands and events, processRound order). User decisions: ' + P + '/decisions.md. Planner rulings: ' + P + '/canonical-rulings.md. Agent-workflow research (work-package template, sizing, CI guard, AGENTS.md draft, session prompt, human checkpoints): ' + AW + ' section 3.',
].join('\n')

const FILE_RULES = 'Write only the files you are told to write. Write a complete first version early and refine it in place. Scratch scripts go in ' + R + '/_work/wp/scratch/. If the Write tool refuses a file, do not work around it; return the full content in refusedFiles and the orchestrator will save it.'

const REFUSED = {
  type: 'array',
  items: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] },
}
const WP_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'WP-NNN' },
    slug: { type: 'string' },
    title: { type: 'string' },
    milestone: { type: 'string' },
    lane: { type: 'string' },
    type: { type: 'string' },
    size: { type: 'string' },
  },
  required: ['id', 'slug', 'title', 'milestone', 'lane', 'type', 'size'],
}
const INDEX_SCHEMA = {
  type: 'object',
  properties: {
    wps: { type: 'array', items: WP_ITEM, description: 'Every work package in the index, in ID order' },
    uncoveredRules: { type: 'array', items: { type: 'string' }, description: 'Rule IDs no work package covers, with the reason if deliberate' },
    notes: { type: 'array', items: { type: 'string' } },
    refusedFiles: REFUSED,
  },
  required: ['wps', 'uncoveredRules', 'notes'],
}
const ISSUE = {
  type: 'object',
  properties: {
    file: { type: 'string', description: 'Absolute path of the file that must change' },
    severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
    location: { type: 'string' },
    problem: { type: 'string' },
    fix: { type: 'string' },
  },
  required: ['file', 'severity', 'location', 'problem', 'fix'],
}
const ISSUES_SCHEMA = {
  type: 'object',
  properties: { issues: { type: 'array', items: ISSUE }, verdict: { type: 'string' } },
  required: ['issues', 'verdict'],
}
const FIX_SCHEMA = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' } },
    applied: { type: 'integer' },
    rejected: { type: 'array', items: { type: 'string' } },
    openIssues: { type: 'array', items: { type: 'string' } },
    refusedFiles: REFUSED,
  },
  required: ['files', 'applied', 'rejected', 'openIssues'],
}
const WRITE_SCHEMA = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
    openIssues: { type: 'array', items: { type: 'string' } },
    refusedFiles: REFUSED,
  },
  required: ['files', 'summary', 'openIssues'],
}

const refused = []
const collect = x => { if (x && x.refusedFiles) x.refusedFiles.forEach(f => refused.push(f)) }

// ---------------------------------------------------------------- Plan
phase('Plan')
const planned = await agent([
  CONTEXT, '',
  '## Your task: the work-package index',
  'Read ' + AW + ' section 3 in full (principles, layout, template, sizing, ordering, milestones table, CI, human checkpoints), ' + ARCH + ' (especially the module DAG, lanes, hot spots, generated registries, commands and events, processRound), every design document\'s table of contents, and the rule index ' + RULE_INDEX_MD + ' (every rule ID with its section and first words). Open design documents wherever you need detail.',
  'Then write:',
  '1. ' + WPD + '/index.json: `{ "version": 1, "milestones": [{id, title, goal, exit, humanCheckpoints[]}], "checkpoints": [{id, after, what, time, pass}], "wps": [ ... ] }`. Each WP: `{id: "WP-NNN", slug, title (imperative), milestone (M0 to M5), lane (A to H per ARCH), type (contract | rules | ui | ai | content | infra | art | audio | tuning), size (S or M only), deps [WP ids], unblocks [WP ids], owns [path globs it may change], reads [paths to read first], specRefs [rule IDs or ID ranges such as "CITY-010..CITY-090", plus document sections], goal (one or two sentences), humanCheckpoint (id or null), status: "todo"}`.',
  '2. ' + WPD + '/README.md: how the work packages are organised; the milestones with their goals and exit criteria; a Mermaid graph of the dependency DAG at milestone level and a per-milestone list; the waves (which WPs can run in parallel, at most one active WP per lane, 3 concurrent sessions in M1 and 4 from M2 per the research); the human checkpoints; how to dispatch the next WP.',
  '',
  'Rules for cutting work packages:',
  '- Sizes from the research: S is at most about 1 human-hour and 300 changed non-generated lines; M is 1 to 3 hours, at most 600 lines and at most 15 acceptance criteria. No L: split it.',
  '- M0 is serial foundation: scaffold, lint and CI with the guard job, AGENTS.md and skills; core hex, RNG, fixed-point and tables; the contract WP(s) that create the GameState types, command and event unions, registry codegen, Breakdown, schemas, invariants, hashing and serialisation exactly as ARCH specifies; the test kit (makeState ASCII maps, fixture ruleset, goldens, simulation CLI, window.__game debug API); the ruleset loader. Split contract work so no contract WP exceeds M.',
  '- M1 is one playable vertical slice (map, visibility, movement, cities and growth, production, combat, ancient research, turn loop, map render, unit display, UI shell, basic city screen, AI v1, save/load, setup screen). Then M2 core empire, M3 world systems, M4 victory and content, M5 polish and tuning, following the research milestones table but extended to every system in the design documents.',
  '- Per system: a headless rules WP first, then its UI and AI WPs. Content (data/rules JSON transcription from the design tables) gets its own content WPs so rules WPs can use fixture data. Tuning WPs come after the nightly simulation exists.',
  '- Every rule ID in the rule index must be covered by exactly one WP\'s specRefs as its implementer (other WPs may read it). Write a script to verify this from ' + RULE_INDEX_JSON + ' and list any rule deliberately left uncovered (for example a rule that is pure documentation) in uncoveredRules with the reason.',
  '- WPs in the same wave and different lanes must not own overlapping paths. Only contract WPs own hot-spot files. Dependencies must form a DAG.',
  '- Expect roughly 100 to 140 WPs for this scope. Number them in steps that leave gaps per milestone (M0: 001 to 009, M1: 010 to 049, M2: 050 to 099, and so on as needed).',
  FILE_RULES,
  'Return the structured result: every WP in ID order, uncovered rules and notes. It is data for a script.',
].join('\n'), { label: 'plan:index', phase: 'Plan', schema: INDEX_SCHEMA })
collect(planned)
if (!planned) return { error: 'planner failed' }
log(planned.wps.length + ' work packages planned')

phase('Index check')
const checked = await agent([
  CONTEXT, '',
  '## Your task: check and fix the work-package index',
  'Read ' + WPD + '/index.json and ' + WPD + '/README.md. Write and run a script (in ' + R + '/_work/wp/scratch/) that checks, then fix index.json and README.md in place:',
  '1. Rule coverage against ' + RULE_INDEX_JSON + ': every rule ID implemented by exactly one WP (ranges expanded); flag duplicates and gaps.',
  '2. The dependency graph is acyclic, every dep exists, unblocks mirrors deps, and no WP depends on a later milestone.',
  '3. Ownership: no two WPs that could run in parallel (neither depends transitively on the other) own overlapping globs, unless they are in the same lane; hot-spot files (ARCH Table 3.3) are owned only by contract WPs.',
  '4. Sizing sanity: no WP covers so many rules that it cannot fit M (as a rule of thumb more than about 25 non-trivial rules, or rules from more than two documents, is suspicious); split such WPs, keeping IDs unique.',
  '5. Each milestone ends in a state a human can play or inspect, and its exit criteria and checkpoints match ' + AW + ' 3.10.',
  '6. Every system in the design documents and every user decision in ' + P + '/decisions.md has WPs for rules, UI, AI and content where applicable.',
  FILE_RULES,
  'Return the structured result with the full, final WP list in ID order. It is data for a script.',
].join('\n'), { label: 'check:index', phase: 'Index check', schema: INDEX_SCHEMA })
collect(checked)
const wps = (checked && checked.wps && checked.wps.length) ? checked.wps : planned.wps
log(wps.length + ' work packages after the index check')

// Batches: keep milestone and lane together, about 6 per batch.
const sorted = wps.slice().sort((a, b) => (a.milestone + a.lane + a.id).localeCompare(b.milestone + b.lane + b.id))
const batches = []
let cur = []
sorted.forEach(w => {
  if (cur.length && (cur.length >= 6 || cur[0].milestone !== w.milestone)) { batches.push(cur); cur = [] }
  cur.push(w)
})
if (cur.length) batches.push(cur)
log(batches.length + ' writing batches')

const TEMPLATE = [
  'Each WP file is ' + WPD + '/<id>-<slug>.md, at most 400 lines, with these sections in this order (the research template, ' + AW + ' 3.3):',
  '- Header table: ID, Title, Milestone, Lane, Type, Size, Depends on, Unblocks, Parallel-safe with, Human checkpoint.',
  '- Goal: one or two sentences of outcome visible to a player or a test.',
  '- Owns / Reads / Must not touch: globs it may change (from index.json), files to read first (always AGENTS.md, docs/progress/STATUS.md and the cited design sections), and what is off limits.',
  '- Spec: the rules this WP implements, cited by ID, with the exact rule text, formulas, numbers and tables copied in so the WP is self-contained. For long tables cite the design section and copy the rows this WP needs.',
  '- Data: ruleset entries this WP adds or relies on, with values (content WPs list every entry).',
  '- Interfaces: exact TypeScript signatures it provides and consumes, matching ARCH names (state slices, commands, events, functions, file paths).',
  '- Acceptance criteria: WP-NNN-AC1 ... ACn (at most 15), each Given/When/Then with exact numbers and, where position matters, an ASCII map for makeState; prefer the design document\'s own test scenarios; every criterion cites its rule IDs.',
  '- Verification: the exact commands (npm run check:fast, npm run check, npm run test -- <pattern>, npm run e2e -- --grep WP-NNN, npm run sim ...) and expected results; screenshot names for UI WPs.',
  '- Definition of done: the research checklist (criteria mapped to green tests, check green after rebase, guard clean, log updated, deviations listed, review clean, human approval).',
  '- Out of scope: the tempting neighbouring work, naming the WP that owns it.',
  '- Budget and stop conditions: session size cap, one restart, when to write "NEEDS HUMAN".',
  '- Hand-off: what the progress log must record for the WPs it unblocks.',
].join('\n')

function writePrompt(batch) {
  return [
    CONTEXT, '',
    '## Your task: write these work packages',
    batch.map(w => '- ' + w.id + ' ' + w.title + ' (' + w.milestone + ', lane ' + w.lane + ', ' + w.type + ', ' + w.size + ')').join('\n'),
    'Their index entries (deps, owns, reads, specRefs, goal) are in ' + WPD + '/index.json; read ' + WPD + '/README.md for context. Read every design section and ARCH section their specRefs cite, in full. Do not change index.json; if an entry is wrong (for example a missing dependency or an owns glob that is too narrow), say so in openIssues.',
    TEMPLATE,
    'The reader is a coding agent that has only the repository. Everything it needs must be in the WP or in a file the WP tells it to read. Never leave a decision to it that the design documents settle; never invent rules the design documents do not contain (if you find a gap, put it in openIssues and write the WP so the gap is explicit, for example as a "NEEDS HUMAN" stop condition).',
    FILE_RULES,
    'Return the structured result; it is data for a script.',
  ].join('\n')
}
function reviewPrompt(batch) {
  return [
    CONTEXT, '',
    '## Your task: review these work packages as the agent who must build them',
    batch.map(w => '- ' + WPD + '/' + w.id + '-' + w.slug + '.md').join('\n'),
    'For each, act as the coding agent starting a session with only the repository. Check: every template section present; the WP is self-contained (rules and numbers copied correctly from the cited design sections: verify against the source); acceptance criteria are concrete, testable, numerically right (recompute) and cover the goal; interfaces match ARCH names and signatures; owns globs cover every file the work needs and nothing outside its lane; dependencies are sufficient (could it start once its deps are merged?); size fits M (at most 600 changed lines, at most 15 criteria); out-of-scope names the right owners; no decision is left that the design documents settle.',
    'Do not edit files. Report each problem with the file path and a concrete fix.',
    'Return the structured result; it is data for a script.',
  ].join('\n')
}
function fixPrompt(issues, origin) {
  return [
    CONTEXT, '',
    '## Your task: apply fixes',
    'A ' + origin + ' found the problems below. Apply every one you agree with by editing the named files in place; give reasons for any you reject. Do not change index.json except to fix a WP entry an issue explicitly names (deps, owns, reads), and keep IDs stable.',
    JSON.stringify(issues, null, 1),
    FILE_RULES,
    'Return the structured result; it is data for a script.',
  ].join('\n')
}

phase('Write WPs')
const repoFilesTask = agent([
  CONTEXT, '',
  '## Your task: the in-repository agent files',
  'Read ' + AW + ' section 3 in full, ' + ARCH + ' (scripts, layout, lanes, guard rules, determinism rules), ' + WPD + '/index.json and README.md, ' + D + '/README.md and ' + D + '/testing-balance.md. Then write these files under ' + REPO + ':',
  '- AGENTS.md: the always-on rules for every coding session, at most 12 KiB and 200 lines, adapted from the research draft to the real scripts, paths and rules in ARCH (start of session, commands, architecture rules, scope, tests, done, git, NEEDS HUMAN).',
  '- CLAUDE.md: the single line `@AGENTS.md`.',
  '- REVIEW.md: the review rules for the reviewing agent and the human (at most 150 lines).',
  '- .github/pull_request_template.md and .github/PULL_REQUEST_TEMPLATE/devin_pr_template.md (identical): criteria table, commands run with output tail, screenshots, deviations / not done, NEEDS HUMAN items.',
  '- docs/plan/overview.md: the game in one page (pitch, pillars, what a game looks like from turn 1 to victory), the user decisions, the scope and non-goals, the milestones, the document map (which file holds what), a glossary of game and project terms.',
  '- docs/plan/devin-setup.md: how to set the repository up for Devin (environment blueprint or setup commands, Knowledge entries, the session prompt template from the research filled with this project\'s paths, the dispatch procedure, parallel-session limits, what to do with NEEDS HUMAN, how to measure cost on the first 5 WPs), plus the equivalent notes for Claude Code cloud and other agents.',
  '- docs/progress/STATUS.md: the initial status (nothing merged, current wave = M0, known issues none) in the format the research gives, and docs/progress/log/README.md explaining the per-WP log format (Progress, Surprises, Decision Log, Deviations / Not done, Outcomes).',
  '- .agents/skills/<name>/SKILL.md for start-wp, run-checks, update-goldens, add-ruleset-entry, visual-check and finish-wp (each at most 100 lines, concrete procedures using the real scripts).',
  FILE_RULES,
  'Return the structured result; it is data for a script.',
].join('\n'), { label: 'repo-files', phase: 'Repo files', schema: WRITE_SCHEMA })

const batchResults = await pipeline(
  batches,
  b => agent(writePrompt(b), { label: 'write:' + b[0].id + '..' + b[b.length - 1].id, phase: 'Write WPs', schema: WRITE_SCHEMA }),
  (w, b) => agent(reviewPrompt(b), { label: 'review:' + b[0].id + '..' + b[b.length - 1].id, phase: 'Review WPs', schema: ISSUES_SCHEMA }).then(rv => ({ w, rv })),
  (prev, b) => {
    const issues = (prev.rv && prev.rv.issues) || []
    if (!issues.length) return Object.assign({ fx: null }, prev)
    return agent(fixPrompt(issues, 'reviewer acting as the builder'), { label: 'fix:' + b[0].id + '..' + b[b.length - 1].id, phase: 'Review WPs', schema: FIX_SCHEMA })
      .then(fx => Object.assign({ fx }, prev))
  },
)
batchResults.forEach(x => { if (x) { collect(x.w); collect(x.fx) } })
const repoFiles = await repoFilesTask
collect(repoFiles)

// ---------------------------------------------------------------- Dry run
phase('Dry run')
const byMilestone = {}
wps.forEach(w => { (byMilestone[w.milestone] = byMilestone[w.milestone] || []).push(w) })
const samples = []
Object.keys(byMilestone).sort().forEach(m => {
  const list = byMilestone[m]
  samples.push(list[0])
  if (list.length > 4) samples.push(list[Math.floor(list.length / 2)])
})
const dry = await parallel(samples.map(w => () => agent([
  CONTEXT, '',
  '## Your task: dry-run work package ' + w.id + ' as the builder',
  'You are the coding agent assigned ' + w.id + ' ("' + w.title + '"). You have only the repository files under ' + REPO + ' (pretend the earlier work packages it depends on are merged and match their WP files). Do not read anything under ' + R + ' or the plan-level files outside ' + REPO + '. Follow AGENTS.md and the WP exactly as written, and plan the implementation in detail (files, functions, tests) without writing code. Record every point where you would have to stop and ask, guess, or contradict another file: missing or conflicting numbers, interfaces that do not exist in ARCH or in the WPs it depends on, unclear acceptance criteria, files it must change but does not own, commands or scripts that do not exist, setup gaps.',
  'Do not edit files. Report each problem with the file that must change and a concrete fix.',
  'Return the structured result; it is data for a script.',
].join('\n'), { label: 'dry-run:' + w.id, phase: 'Dry run', schema: ISSUES_SCHEMA })).concat([() => agent([
  CONTEXT, '',
  '## Your task: completeness critic for the whole plan',
  'Read ' + P + '/decisions.md, ' + P + '/canonical-rulings.md, ' + REPO + '/docs/plan/overview.md, ' + WPD + '/README.md and index.json, AGENTS.md, and skim the design documents and a spread of WP files. Ask: what is missing for a cloud agent to take this from an empty repository to the finished, polished game the user asked for? Look for: systems or screens without WPs; WPs without the content they need; missing art, audio, onboarding or tuning work; missing human checkpoints; no path for fixing bugs found in playtests; risks without mitigation (AI competence, performance, pacing, save compatibility); any contradiction between the overview, the index and the design documents.',
  'Do not edit files. Report each problem with the file that must change and a concrete fix.',
  'Return the structured result; it is data for a script.',
].join('\n'), { label: 'critic:plan', phase: 'Dry run', schema: ISSUES_SCHEMA })]))

const byFile = {}
dry.forEach(d => { if (d) d.issues.forEach(i => { (byFile[i.file] = byFile[i.file] || []).push(i) }) })
const fileKeys = Object.keys(byFile)
log('Dry-run issues by file: ' + fileKeys.length + ' files')

phase('Final fixes')
// Group small files together so each fixer has a sensible amount of work, but never split one file across fixers.
const groups = []
let g = [], n = 0
fileKeys.forEach(f => {
  if (g.length && (n + byFile[f].length > 25 || g.length >= 6)) { groups.push(g); g = []; n = 0 }
  g.push(f); n += byFile[f].length
})
if (g.length) groups.push(g)
const finals = await parallel(groups.map((grp, i) => () => agent(
  fixPrompt(grp.flatMap(f => byFile[f]), 'dry run by builder agents and a completeness critic'),
  { label: 'final-fix:' + (i + 1), phase: 'Final fixes', schema: FIX_SCHEMA })))
finals.forEach(collect)

return {
  wpCount: wps.length,
  uncovered: checked ? checked.uncoveredRules : planned.uncoveredRules,
  indexNotes: (planned.notes || []).concat(checked ? checked.notes : []),
  writerOpen: batchResults.filter(Boolean).flatMap(x => (x.w && x.w.openIssues) || []),
  fixRejected: batchResults.filter(Boolean).flatMap(x => (x.fx && x.fx.rejected) || []),
  repoFiles: repoFiles ? { files: repoFiles.files, open: repoFiles.openIssues } : null,
  dryVerdicts: dry.map((d, i) => ({ sample: i < samples.length ? samples[i].id : 'critic', verdict: d ? d.verdict : null, issues: d ? d.issues.length : null })),
  finalOpen: finals.filter(Boolean).flatMap(f => f.openIssues),
  finalRejected: finals.filter(Boolean).flatMap(f => f.rejected),
  refusedContent: refused,
}

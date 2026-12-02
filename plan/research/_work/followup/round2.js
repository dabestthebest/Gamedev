export const meta = {
  name: 'civ-plan-consistency-round2',
  description: 'Second consistency round on the design specification: fresh cross-document lenses plus triage of open items, per-file fixes, then a contract-completeness check and final fixes',
  phases: [
    { title: 'Lenses', detail: '6 cross-document lenses on the current documents + 3 open-item triagers' },
    { title: 'Fix', detail: 'one fixer chain per file' },
    { title: 'Contract check', detail: 'architecture conformance and unresolved contract requests' },
    { title: 'Final fix', detail: 'one fixer chain per file with remaining findings' },
  ],
}

const P = '/home/dabest/gamedev/plan'
const R = P + '/research'
const REPO = P + '/repo'
const D = REPO + '/docs/design'
const ARCH = REPO + '/docs/architecture.md'
const F = R + '/_work/followup'

const DOC_FILES = ['content-registry.md', 'technology.md', 'map.md', 'tiles-improvements.md', 'cities.md', 'districts-buildings-wonders.md', 'units-combat.md', 'eras-ages.md', 'culture-policies.md', 'religion.md', 'great-people.md', 'loyalty.md', 'trade.md', 'city-states.md', 'diplomacy.md', 'world.md', 'civilizations.md', 'victory-flow.md', 'ai.md', 'ui-ux.md', 'art-audio.md', 'testing-balance.md']
const pathOf = f => f === 'architecture.md' ? ARCH : (f === 'README.md' ? D + '/README.md' : D + '/' + f)
const docList = DOC_FILES.map(f => '- ' + D + '/' + f).join('\n') + '\n- ' + ARCH

const CONTEXT = [
  '## Project',
  'A compact Civilization VI-style 4X browser game will be built by a cloud coding agent from this plan. The rulebook is in ' + D + ' (22 design documents with rule IDs; conventions in ' + D + '/README.md, including which document owns which system) plus ' + ARCH + ' (code architecture: state model, commands, events, exports per system in Table 3.1b, processRound, write ownership). Binding inputs, in precedence order: ' + P + '/decisions.md (the user\'s decisions), ' + P + '/canonical-rulings.md (planner rulings; section E was added today and answers questions earlier agents raised; rulings A2, A11 and A12 were amended today to the recalibrated values), then the documents themselves.',
  'This is the second consistency round. A first round already fixed about 150 problems, but each fixer could edit only its own file, so many follow-ups that belong to other files were left as notes. The goal now is a rulebook with no contradictions between documents and no unresolved contract requests (ruling E22).',
].join('\n')

const FILE_RULES = 'Scratch scripts go in ' + F + '/scratch/. If the Write or Edit tool refuses a change, do not work around it; return the full file content in refusedFiles.'
const REFUSED = { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } }
const ISSUE = {
  type: 'object',
  properties: {
    file: { type: 'string', description: 'File name only, e.g. cities.md or architecture.md' },
    severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
    location: { type: 'string' },
    problem: { type: 'string' },
    fix: { type: 'string', description: 'The concrete change, with exact text or values where relevant' },
  },
  required: ['file', 'severity', 'location', 'problem', 'fix'],
}
const ISSUES_SCHEMA = { type: 'object', properties: { issues: { type: 'array', items: ISSUE }, verdict: { type: 'string' } }, required: ['issues', 'verdict'] }
const FIX_SCHEMA = {
  type: 'object',
  properties: {
    applied: { type: 'integer' },
    rejected: { type: 'array', items: { type: 'string' } },
    crossFile: { type: 'array', items: ISSUE, description: 'Changes you found necessary in OTHER files (you may not edit them); each assigned to its file' },
    openIssues: { type: 'array', items: { type: 'string' }, description: 'Only genuine planner decisions not covered by canonical-rulings.md' },
    refusedFiles: REFUSED,
  },
  required: ['applied', 'rejected', 'crossFile', 'openIssues'],
}

const ISSUE_RULE = 'Do not edit any file. For every problem name the one file that must change (if two documents conflict, pick the one that should yield, using the precedence above and the ownership table in ' + D + '/README.md) and give the concrete fix. Merge duplicates. Report at most 80 issues, most important first.'

const LENSES = [
  { key: 'registry', job: 'Content-ID conformance. Write and run a script that extracts every `category.name` content ID used in every design document and in architecture.md and compares them with content-registry.md: IDs used but not registered; registered IDs no owning document specifies; display-name, unlock-tech, era and cost disagreements between the registry, technology.md and owning documents.' },
  { key: 'economy', job: 'Economy and pacing consistency across technology.md, tiles-improvements.md, cities.md, districts-buildings-wonders.md, culture-policies.md, religion.md, great-people.md, trade.md, eras-ages.md, victory-flow.md and testing-balance.md. Every shared number must agree, including the values amended today in rulings A2, A11 and A12 (district base 75, tech costs 90/190/355/675, policy multiplier 11), and every test scenario that uses them must be recomputed. Old values (60, 75/180/340/600, 13,000, multiplier 10) must not survive anywhere except in derivation notes that say they were superseded.' },
  { key: 'military', job: 'Military, world and AI consistency across units-combat.md, world.md, map.md, ai.md, civilizations.md, diplomacy.md, city-states.md, loyalty.md and victory-flow.md: unique units and buildings follow the general rules; the AI uses only rules that exist, with the right numbers; barbarian rules agree; map counts agree; domination and elimination agree (there is no conquest victory); ruling section E items that affect these documents are applied.' },
  { key: 'architecture', job: 'Architecture conformance and contract completeness (ruling E22). Write a script that finds every contract request in the design documents (sections titled contract additions or contract changes, section 6 interaction rows that ask ARCH for something, any text saying architecture.md must or should add, carry, list or define something), then check each against architecture.md: GameState fields and types, commands and payloads, events and payloads and causes, exports per system in Table 3.1b, the settle pass, createGame and init context, ruleset files and records, RNG streams, debug ops, npm scripts, save fields, write ownership. Also check that every per-turn rule in every document has its place in processRound. Report each unresolved request as an issue on architecture.md (or on the design document, if the request should be withdrawn because another document already covers it).' },
  { key: 'surfaces', job: 'Player and AI surface coverage. For every decision a player can make and every number a player needs, check that ui-ux.md gives it a screen, control or tooltip (with a Breakdown where a number is shown), that art-audio.md has its art and sounds with matching art keys, that ai.md has the matching AI decision, and that tests exist. Check the notification catalogue in ui-ux.md against the Events in architecture.md, the fixture names between ui-ux.md and testing-balance.md (ruling E10: testing-balance owns them), and notification sound and pulse rules (ruling E11).' },
  { key: 'decisions', job: 'Compliance with the user\'s decisions and the planner\'s rulings. Check every row of decisions.md, every planner default, and every ruling in canonical-rulings.md (especially section E and the amended A2, A11, A12) against the documents: nothing chosen is missing or thinned, nothing cut has returned, each ruling is applied where it applies. Check the anti-slog ruling B12 and the top player-feedback rules in ' + R + '/player-feedback.md section 3.1 are implemented by concrete rules.' },
]

phase('Lenses')
const lensJobs = LENSES.map(l => () => agent([
  CONTEXT, '', '## Documents', docList, '',
  '## Your task: cross-document check, lens "' + l.key + '"', l.job, '',
  'Earlier agents left notes in ' + F + '/open-items.md; you may use them as hints, but report only problems that exist in the current files.',
  ISSUE_RULE, 'Return the structured result; it is data for a script.',
].join('\n'), { label: 'lens:' + l.key, phase: 'Lenses', schema: ISSUES_SCHEMA }))
const triageJobs = [1, 2, 3].map(k => () => agent([
  CONTEXT, '', '## Documents', docList, '',
  '## Your task: triage open items, part ' + k + ' of 3',
  'Read ' + F + '/open-items-' + k + '.md. It holds notes from earlier writers, fixers and reconcilers: requests to change other files, questions for the planner, and rejected fixes. Many have since been resolved. For each item, check the CURRENT files. If the problem still exists, report it as an issue on the file that must change, applying canonical-rulings.md (section E answers most planner questions). If it is resolved, or a ruling settles it the other way, drop it. If it is a genuine planner question no ruling answers, report it with file "PLANNER" and your recommended answer as the fix.',
  ISSUE_RULE, 'Return the structured result; it is data for a script.',
].join('\n'), { label: 'triage:' + k, phase: 'Lenses', schema: ISSUES_SCHEMA }))
const found = await parallel(lensJobs.concat(triageJobs))

function groupByFile(issueLists) {
  const by = {}
  issueLists.forEach(list => (list || []).forEach(is => {
    const f = (is.file || '').split('/').pop()
    ;(by[f] = by[f] || []).push(is)
  }))
  return by
}
const planner = []
let byFile = groupByFile(found.filter(Boolean).map(x => x.issues))
if (byFile.PLANNER) { planner.push(...byFile.PLANNER); delete byFile.PLANNER }
log('Round-2 issues by file: ' + Object.keys(byFile).map(f => f + ' ' + byFile[f].length).join(', '))

function fixPrompt(file, issues, origin) {
  return [
    CONTEXT, '',
    '## Your task: revise ' + pathOf(file),
    origin + ' found the problems below in this file. Apply every one you agree with by editing ' + pathOf(file) + ' in place. You may edit only this file. If applying an issue requires a change in another file, apply your side and describe the other side in crossFile (assigned to that file). Reject an issue only with a reason (for example, the other document should change instead; then put that change in crossFile). Keep rule IDs stable. Re-verify every test scenario your changes affect.',
    'Issues (JSON):', JSON.stringify(issues, null, 1),
    FILE_RULES, 'Return the structured result; it is data for a script.',
  ].join('\n')
}

// One chain per file; long lists are split into chunks applied one after another on the same file.
async function fixChain(file, issues, origin, phaseName) {
  const CHUNK = 30
  const results = []
  for (let i = 0; i < issues.length; i += CHUNK) {
    const part = issues.slice(i, i + CHUNK)
    const label = 'fix:' + file + (issues.length > CHUNK ? ' ' + (i / CHUNK + 1) : '')
    const r = await agent(fixPrompt(file, part, origin), { label, phase: phaseName, schema: FIX_SCHEMA })
    results.push(r)
  }
  return { file, results: results.filter(Boolean) }
}

phase('Fix')
const fixed = await parallel(Object.keys(byFile).map(f => () => fixChain(f, byFile[f], 'A second-round consistency checker', 'Fix')))
const refused = []
const cross = []
fixed.filter(Boolean).forEach(x => x.results.forEach(r => {
  ;(r.refusedFiles || []).forEach(q => refused.push(q))
  ;(r.crossFile || []).forEach(q => cross.push(q))
  ;(r.openIssues || []).forEach(q => planner.push({ file: x.file, problem: q }))
}))
log(cross.length + ' cross-file follow-ups from the fixers')

phase('Contract check')
const contract = await agent([
  CONTEXT, '', '## Documents', docList, '',
  '## Your task: final contract and consistency check',
  LENSES[3].job,
  'Also verify the follow-ups below, which fixers in this round said other files need; report those that are still needed (as issues on the right file) and drop the ones already done.',
  'Follow-ups (JSON):', JSON.stringify(cross, null, 1),
  ISSUE_RULE, 'Return the structured result; it is data for a script.',
].join('\n'), { label: 'check:contract', phase: 'Contract check', schema: ISSUES_SCHEMA })

let byFile2 = groupByFile(contract ? [contract.issues] : [cross])
if (byFile2.PLANNER) { planner.push(...byFile2.PLANNER); delete byFile2.PLANNER }
log('Final issues by file: ' + Object.keys(byFile2).map(f => f + ' ' + byFile2[f].length).join(', '))

phase('Final fix')
const fixed2 = await parallel(Object.keys(byFile2).map(f => () => fixChain(f, byFile2[f], 'The final contract and consistency check', 'Final fix')))
const leftover = []
fixed2.filter(Boolean).forEach(x => x.results.forEach(r => {
  ;(r.refusedFiles || []).forEach(q => refused.push(q))
  ;(r.crossFile || []).forEach(q => leftover.push(q))
  ;(r.openIssues || []).forEach(q => planner.push({ file: x.file, problem: q }))
}))

return {
  lensVerdicts: found.map((x, i) => ({ lens: i < LENSES.length ? LENSES[i].key : 'triage:' + (i - LENSES.length + 1), verdict: x ? x.verdict : null, count: x ? x.issues.length : null })),
  round1: Object.keys(byFile).map(f => ({ file: f, issues: byFile[f].length })),
  contractVerdict: contract ? contract.verdict : null,
  round2: Object.keys(byFile2).map(f => ({ file: f, issues: byFile2[f].length })),
  rejected: fixed.concat(fixed2).filter(Boolean).flatMap(x => x.results.flatMap(r => (r.rejected || []).map(q => x.file + ': ' + q))),
  leftoverCrossFile: leftover,
  plannerQuestions: planner,
  refusedContent: refused,
}

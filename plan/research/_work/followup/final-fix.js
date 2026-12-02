export const meta = {
  name: 'civ-plan-final-fixes',
  description: 'Apply the last cross-file follow-ups and planner rulings (section F) to the design documents, one fixer per file',
  phases: [{ title: 'Fix', detail: 'one fixer per file' }],
}
const P = '/home/dabest/gamedev/plan'
const D = P + '/repo/docs/design'
const ARCH = P + '/repo/docs/architecture.md'
const pathOf = f => f === 'architecture.md' ? ARCH : D + '/' + f
const REFUSED = { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } }
const FIX_SCHEMA = {
  type: 'object',
  properties: {
    applied: { type: 'integer' },
    rejected: { type: 'array', items: { type: 'string' } },
    openIssues: { type: 'array', items: { type: 'string' } },
    refusedFiles: REFUSED,
  },
  required: ['applied', 'rejected', 'openIssues'],
}
const files = args
const ISSUES = P + '/research/_work/followup/final-issues.json'
phase('Fix')
const results = await parallel(files.map(f => () => agent([
  'A compact Civilization VI-style browser 4X is specified in ' + D + ' (design documents with rule IDs; conventions and document ownership in ' + D + '/README.md) and ' + ARCH + ' (code architecture). Binding inputs in precedence order: ' + P + '/decisions.md, ' + P + '/canonical-rulings.md (sections E and F are the latest rulings), then the documents. Two consistency rounds have already run; these are the last follow-ups.',
  '',
  '## Your task: revise ' + pathOf(f),
  'Apply each item below by editing ' + pathOf(f) + ' in place; edit no other file. Keep rule IDs stable (correct in place, or withdraw and add a new ID). Re-verify any test scenario your change affects. Reject an item only with a reason (for example, it is already done).',
  'Your items are the array under the key "' + f + '" in ' + ISSUES + ' (read that file).',
  'If the Edit or Write tool refuses a change, do not work around it; return the full file in refusedFiles.',
  'Return the structured result; it is data for a script.',
].join('\n'), { label: 'fix:' + f, phase: 'Fix', schema: FIX_SCHEMA }).then(r => ({ file: f, r }))))
return results.filter(Boolean).map(x => ({ file: x.file, applied: x.r && x.r.applied, rejected: x.r && x.r.rejected, open: x.r && x.r.openIssues, refused: x.r && x.r.refusedFiles }))

import { readFile } from 'node:fs/promises';
import type { GateRow } from './smoke.ts';

type Issue = { number: number; body?: string | null; user?: { login: string } | null };
type API = {
  rest: {
    issues: {
      listForRepo: unknown;
      create(input: Repo & { title: string; body: string }): Promise<unknown>;
      update(
        input: Repo & { issue_number: number; title?: string; body: string; state?: 'closed' },
      ): Promise<unknown>;
    };
  };
  paginate(method: unknown, params: Repo & { state: 'open' }): Promise<Issue[]>;
};
type Repo = { owner: string; repo: string };
type Context = { repo: Repo; runId: number; runNumber: number; serverUrl: string };
const GREEN_NIGHTS_TO_CLOSE = 2;

export function gateIssueUpdates(
  rows: GateRow[],
  issues: Issue[],
  batch: string,
  runNumber: number,
  report: string,
) {
  return [...new Set(rows.map(({ gate }) => gate))].flatMap((gate) => {
    const marker = `<!-- sim-gate:${batch}:${gate} -->`;
    const issue = issues.find(
      ({ body, user }) => user?.login === 'github-actions[bot]' && body?.includes(marker),
    );
    const previous = Number(/<!-- run:(\d+) -->/.exec(issue?.body ?? '')?.[1] ?? 0);
    if (previous >= runNumber) return [];
    const fail = rows.find((row) => row.gate === gate && row.status === 'FAIL');
    if (!fail && !issue) return [];
    const pass = rows.filter((row) => row.gate === gate).every(({ status }) => status === 'PASS');
    const streak =
      previous === runNumber - 1
        ? Number(/<!-- green:(\d+) -->/.exec(issue?.body ?? '')?.[1] ?? 0)
        : 0;
    const greens = pass ? streak + 1 : 0;
    return [
      {
        number: issue?.number,
        title: fail
          ? `nightly: ${gate} FAIL (${fail.value}; fail band ${fail.failBand})`
          : undefined,
        body:
          `${marker}\n<!-- run:${runNumber} -->\n<!-- green:${greens} -->\n\n` +
          `[Download the simulation report from the workflow artifacts](${report}).\n\n` +
          (fail
            ? `Failing metrics: ${rows
                .filter((row) => row.gate === gate && row.status === 'FAIL')
                .map(({ metric }) => metric)
                .join(', ')}`
            : `Consecutive passes: ${greens}.`),
        close: greens >= GREEN_NIGHTS_TO_CLOSE,
      },
    ];
  });
}

export async function syncGateIssues(github: API, context: Context, batch: string) {
  const raw = await readFile('game/artifacts/sim-results.json', 'utf8').catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    },
  );
  if (raw === null) return;
  const { gates, timing } = JSON.parse(raw) as {
    gates?: GateRow[];
    timing?: { gates?: GateRow[] };
  };
  const rows = [...(gates ?? []), ...(timing?.gates ?? [])];
  if (!rows.length) return;
  const { repo, runId, runNumber, serverUrl } = context;
  const issues = github.rest.issues;
  const open = await github.paginate(issues.listForRepo, { ...repo, state: 'open' });
  const report = `${serverUrl}/${repo.owner}/${repo.repo}/actions/runs/${runId}`;
  for (const { number, title, body, close } of gateIssueUpdates(
    rows,
    open,
    batch,
    runNumber,
    report,
  )) {
    if (number !== undefined)
      await issues.update({
        ...repo,
        issue_number: number,
        ...(title ? { title } : {}),
        body,
        ...(close ? { state: 'closed' } : {}),
      });
    else if (title) await issues.create({ ...repo, title, body });
  }
}

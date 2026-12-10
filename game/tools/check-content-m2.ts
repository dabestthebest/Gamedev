import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checkContentRecords, readContentInputs } from './check-content.ts';
import { loadRuleset } from './validate-data.ts';

type Owners = {
  categories: Readonly<Record<string, string>>;
  records: Readonly<Record<string, string>>;
};
type WorkPackage = {
  id: string;
  slug: string;
  milestone: string;
  specRefs: string[];
};

export function milestoneReferences(
  design: readonly string[],
  briefs: readonly string[],
  specRefs: readonly string[],
) {
  const ids = new Set<string>();
  const collect = (text: string) => {
    for (const [id] of text.matchAll(/\b[a-z]+\.[a-z0-9_]+\b/g)) ids.add(id);
  };
  for (const brief of briefs) collect(brief);
  const ranges = specRefs.map((ref) => ref.split('..'));
  for (const doc of design)
    for (const line of doc.split('\n')) {
      const rule = /^- \*\*([A-Z]{2,6}-\d{3}[a-z]?)\*\*/.exec(line)?.[1];
      if (
        rule &&
        ranges.some(
          ([start, end]) =>
            start === rule ||
            (start &&
              end &&
              rule.split('-')[0] === start.split('-')[0] &&
              start <= rule &&
              rule <= end),
        )
      )
        collect(line);
    }
  return ids;
}

export function checkMilestoneRoster(
  { catalog, files }: Pick<ReturnType<typeof readContentInputs>, 'catalog' | 'files'>,
  registered: Readonly<Record<string, unknown>>,
  deferred: unknown,
  packageMilestones: ReadonlyMap<string, string>,
  ownership: Owners,
  references: ReadonlySet<string>,
) {
  const problems = [...catalog.problems, ...checkContentRecords(files, catalog, new Set())];
  const required = new Set<string>();
  const owners = new Map<string, string>();
  for (const id of Object.keys(ownership.records))
    if (!catalog.ids.has(id)) problems.push(`ERROR M2 roster: undocumented owner override ${id}`);
  for (const id of catalog.ids) {
    const owner = ownership.records[id] ?? ownership.categories[id.split('.')[0]!];
    const milestone = owner && packageMilestones.get(owner);
    if (!owner || !milestone || !/^M\d+$/.test(milestone)) {
      problems.push(`ERROR M2 roster: ${id}: no owning work package`);
      continue;
    }
    owners.set(id, owner);
    if (milestone === 'M2' || ((milestone === 'M0' || milestone === 'M1') && references.has(id)))
      required.add(id);
  }
  if (!Array.isArray(deferred)) {
    problems.push('ERROR M2 roster: deferrals must be an array');
    return { problems, required };
  }
  const seen = new Set<string>();
  const validDeferrals = new Set<string>();
  for (const entry of deferred) {
    const { id, status } =
      typeof entry === 'object' && entry ? (entry as Record<string, unknown>) : {};
    if (typeof id !== 'string' || !catalog.ids.has(id)) {
      problems.push(`ERROR M2 roster: undocumented deferred ID ${String(id)}`);
      continue;
    }
    if (seen.has(id)) {
      problems.push(`ERROR M2 roster: duplicate deferral for ${id}`);
      continue;
    }
    seen.add(id);
    const owner =
      typeof status === 'string' ? /^deferred-to-(WP-\d+[a-z]?)$/.exec(status)?.[1] : undefined;
    const milestone = owner && packageMilestones.get(owner);
    if (
      !milestone ||
      Number(milestone.slice(1)) < 3 ||
      owners.get(id) !== owner ||
      Object.keys(entry).length !== 2
    ) {
      problems.push(`ERROR M2 roster: ${id} must name its M3-or-later owning package`);
      continue;
    }
    if (Object.hasOwn(registered, id)) {
      problems.push(`ERROR M2 roster: ${id} is loaded; remove its deferral`);
      continue;
    }
    validDeferrals.add(id);
  }
  for (const [id, owner] of owners) {
    if (Object.hasOwn(registered, id)) continue;
    if (required.has(id)) problems.push(`ERROR M2 roster: ${id}: missing record (${owner})`);
    else if (Number(packageMilestones.get(owner)!.slice(1)) >= 3 && !validDeferrals.has(id))
      problems.push(`ERROR M2 roster: ${id}: missing deferral (${owner})`);
  }
  return { problems, required };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const docs = new URL('../../plan/repo/docs/', import.meta.url);
    const { wps } = JSON.parse(readFileSync(new URL('workpackages/index.json', docs), 'utf8')) as {
      wps: WorkPackage[];
    };
    const ownership = JSON.parse(
      readFileSync(new URL('progress/M2-roster-owners.json', docs), 'utf8'),
    ) as Owners;
    const deferred: unknown = JSON.parse(
      readFileSync(new URL('progress/M2-roster-deferrals.json', docs), 'utf8'),
    );
    const inputs = readContentInputs();
    const m2 = wps.filter(({ milestone }) => milestone === 'M2');
    const references = milestoneReferences(
      Object.values(inputs.docs),
      m2.map(({ id, slug }) =>
        readFileSync(new URL(`workpackages/${id}-${slug}.md`, docs), 'utf8'),
      ),
      m2.flatMap(({ specRefs }) => specRefs),
    );
    const { problems, required } = checkMilestoneRoster(
      inputs,
      loadRuleset().records,
      deferred,
      new Map(wps.map(({ id, milestone }) => [id, milestone])),
      ownership,
      references,
    );
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exitCode = 1;
    } else {
      console.log(`M2 content IDs match (${required.size} required records).`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

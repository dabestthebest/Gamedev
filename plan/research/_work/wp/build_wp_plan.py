"""Render the initial backlog, from packages.txt and the canonical rule inventory."""
import json
import os
import re
from collections import defaultdict
from itertools import islice

from check_wp_plan import MILESTONES, REPO, RULES, WORK, WPS, brief_path, expand


STAGES = (
    ('Foundation', 'A fresh clone is buildable, deterministic and ready for feature work.',
     'Guard and contract tests pass; the human reviews state, registries, fixtures and round order.', ('HC-1',)),
    ('Vertical slice', 'Play a deterministic seeded match on a rendered map.',
     'Production smoke and save/load pass; play 30 turns and review art legibility at 0.5–2× zoom.', ('PT-1', 'AR-1')),
    ('Core empire', 'Develop cities, technologies, policies and trade on land and sea.',
     'Play 100 turns with the full empire loop and no three consecutive empty turns.', ('PT-2',)),
    ('World systems', 'Run all world systems and examine a seeded spectator report.',
     'Play against three AIs to a manual stopping point; verify useful choices, readable AI and no softlocks. Victory is qualified in M4.', ('PT-3',)),
    ('Victory and content', 'Finish complete games with the full roster, content and victory routes.',
     'Play one game per victory route, review every screen and audio, and compare T150–200 pacing with the nightly data and ruling F1.', ('PT-4', 'AR-2')),
    ('Polish and release', 'Qualify art, animation, performance and calibrated balance.',
     'Sign off on release browser, save compatibility, rendering and pacing gates; unresolved release blockers stop shipment.', ('RC',)),
)
CHECKPOINTS = (
    ('HC-0', 'before M0', 'Provision repository and agents; agree on branch protection, ownership, environment and accepted art licences.', '2 h', 'Fresh-session scaffold check is repeatable as soon as WP-001 provides it.'),
    ('HC-1', 'M0', 'Review contract files and dependency boundaries.', '1–2 h', 'Approved, or blocking design changes captured in ADRs.'),
    ('PT-1', 'M1', 'Play at least 30 turns, including a save/load.', '2 h with AR-1', 'Playable vertical slice; record defects as packages.'),
    ('AR-1', 'M1', 'Check tiles, units and icons from 0.5× to 2× zoom.', 'with PT-1', 'Readable base art; record defects.'),
    ('PT-2', 'M2', 'Play 100 turns of the core empire loop.', '3 h', 'No three consecutive empty turns.'),
    ('PT-3', 'M3', 'Play against three AIs with world systems enabled.', '4 h', 'AI stays readable and there are no softlocks. Mission ends manually before victory qualification in M4.'),
    ('PT-4', 'M4', 'Play each victory route with varied civs and difficulty.', '8 h with AR-2', 'Compare results with T150–200 and nightly gates, including F1.'),
    ('AR-2', 'M4', 'Review every screen and the audio mix.', 'with PT-4', 'No blocking usability or presentation issues.'),
    ('RC', 'M5', 'Test Chrome, Firefox and Safari, old saves, and 1080p and 4K.', '2 h', 'Release check passes with TEST-950–970 evidence.'),
)
COMMON_READS = ['AGENTS.md', 'docs/progress/STATUS.md', '../decisions.md',
                '../canonical-rulings.md', 'docs/architecture.md']
CONTENT_READS = {
    'WP-007': 'content-registry map tiles-improvements units-combat cities technology victory-flow',
    'WP-037': 'art-audio',
    'WP-053': 'content-registry districts-buildings-wonders units-combat tiles-improvements culture-policies',
    'WP-071': 'content-registry eras-ages religion city-states great-people trade diplomacy world districts-buildings-wonders',
    'WP-150': 'content-registry units-combat districts-buildings-wonders victory-flow culture-policies',
    'WP-159': 'content-registry ui-ux civilizations',
    'WP-166': 'testing-balance ai',
    'WP-191': 'art-audio',
}


def code(values):
    return ', '.join(f'`{value}`' for value in values) or '—'


def link(path, label=None):
    return f'[{label or path}]({os.path.relpath(REPO / path, WPS)})'


def milestone(number):
    if 40 <= number <= 43:
        return 'M0'
    return next(name for name, limit in zip(MILESTONES, (9, 49, 99, 149, 189, 999)) if number <= limit)


def rule_sources(inventory):
    located, scenarios = {}, defaultdict(list)
    for name, rules in inventory.items():
        path = 'docs/architecture.md' if name == 'architecture.md' else f'docs/design/{name}'
        entries = {row['id']: row for row in rules}
        checking = False
        for line in (REPO / path).read_text(encoding='utf-8').splitlines():
            if line.startswith('## '):
                checking = line.startswith('## 9.')
            match = re.match(r'^\s*(?:[-*]\s*)?\*\*([A-Z]{2,6}-\d{3}[a-z]?)\*\*\s*(.*)', line)
            if match and match[1] in entries:
                located[match[1]] = (path, entries[match[1]]['section'], match[2])
            if checking and re.match(r'^(?:\d+\. |\*\*)', line):
                for rule in set(re.findall(r'\b[A-Z]{2,6}-\d{3}[a-z]?\b', line)) & entries.keys():
                    scenarios[rule].append(line)
    return located, scenarios


def read_packages():
    wps = {}
    for line in (WORK / 'packages.txt').read_text(encoding='utf-8').splitlines():
        if not line or line.startswith('#'):
            continue
        number, lane_type, title, deps, refs, owns, goal = line.split('|')
        wp_id, slug = f'WP-{number}', re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')
        lane, kind = lane_type.split('/')
        stage = milestone(int(number[:3]))
        paths = owns.split()
        if kind != 'contract':
            paths = [path.replace('/**', '/**/!(slice|commands|events).ts') if path.startswith('src/rules/') and path.endswith('/**')
                     else 'data/rules/**/!(manifest).json' if path == 'data/rules/**'
                     else 'src/client/state/**/!(signals.ts)' if path == 'src/client/state/**' else path for path in paths]
        else:
            paths.append('docs/architecture.md')
        if kind == 'content':
            paths.append('tests/fixtures/ruleset/**')
        paths += ['tests/unit/' + path[4:].removesuffix('.ts') + ('.test.ts' if path.endswith('.ts') else '')
                  for path in paths if path.startswith('src/')]
        paths += [f'tests/acceptance/wp-{number}-{slug}.test.ts', f'docs/progress/log/{wp_id}.md']
        if wp_id in wps:
            raise ValueError(f'duplicate package {wp_id}')
        wps[wp_id] = dict(id=wp_id, slug=slug, title=title, milestone=stage, lane=lane,
                          type=kind, size='M', deps=[] if deps == '-' else [f'WP-{x}' for x in deps.split()],
                          unblocks=[], owns=paths, reads=[], specRefs=[] if refs.strip() == '-' else refs.split(),
                          goal=goal, humanCheckpoint=STAGES[int(stage[1])][3][0], status='todo', pr=None)
    for wp in wps.values():
        for dep in wp['deps']:
            wps[dep]['unblocks'].append(wp['id'])
    return wps


def choose_checks(wp):
    if wp['id'] == 'WP-001':
        return '`npm ci`, `npm run typecheck`, and `npm run test:unit` on the fresh scaffold.'
    if wp['type'] == 'ui' or wp['id'] in ('WP-025', 'WP-031', 'WP-038', 'WP-165', 'WP-191', 'WP-192', 'WP-195'):
        return ('`npm run test:acceptance -- -t ' + wp['id'] + '` and, when its browser fixture is available, '
                '`npm run e2e -- --grep ' + wp['id'] + '`; attach screenshots where visual behaviour changes.')
    if wp['type'] == 'content':
        return '`npm run data:check` and `npm run content:check`; use `npm run fixtures:ruleset` only for the approved fixture refresh.'
    if wp['type'] == 'tuning':
        return '`npm run sim -- --gate calibration --games 120 --seed 5000 --focus preferred` and the same command with `--seed 5120`; follow TEST-610 for the complete invocation and paired evidence.'
    if wp['id'] in ('WP-024', 'WP-036', 'WP-037', 'WP-164', 'WP-190'):
        return '`npm run licence:check` and `npm run art:check` once their owning pipeline is present.'
    if wp['id'] == 'WP-161':
        return '`npm run test:determinism`, `npm run test:golden` and `npm run golden:diff` for sanctioned changes.'
    if wp['id'] in ('WP-162', 'WP-163'):
        return '`npm run sim:smoke` and `npm run sim:nightly`; retain gate output and failed seeds.'
    return '`npm run test:acceptance -- -t ' + wp['id'] + '` and the unit/property checks for the touched module.'


NO_RULE_CHECKS = {
    'WP-037': ('For every renderer input, check the manifest asset ID resolves to a packed atlas frame.',
               'Regenerate from pinned source twice; file hashes and displayed credit entries must match.'),
    'WP-041': ('For each remaining system command and event, compare its discriminant, payload fields and optionality to Tables 3.9 and 3.10.',
               'Use type-level negative cases for an unknown discriminant and malformed payload; neither belongs to the public unions.'),
    'WP-166': ('Load each fixture in TEST table 3.9; compare its tiles, actors, active seat and mode to the table recipe.',
               'Load each fixture again with the same seed; verify canonical state equality and no invariant failure.'),
    'WP-191': ('Inspect the existing camera calibration anchors at minimum and maximum zoom with the final atlas.',
               'Switch the accessibility palettes and verify names, badges and emblems remain distinguishable, without changing rules state.'),
}


def anchor(section):
    return re.sub(r'[^\w -]', '', section.lower()).replace(' ', '-')


def brief(wp, packages, owned, located, scenarios):
    def neighbours(ids):
        return ', '.join(f'[{i}]({brief_path(packages[i])})' for i in ids) or '—'

    stage, wp_id = wp['milestone'], wp['id']
    groups = defaultdict(list)
    for rule in owned:
        path, section, _ = located[rule]
        groups[path, section].append(rule)
    docs = [f'docs/design/{name}.md' for name in CONTENT_READS.get(wp_id, '').split()]
    wp['reads'] = list(dict.fromkeys(COMMON_READS + [path for path, _ in groups] + docs))
    lines = [f'# {wp_id}: {wp["title"]}', '', '| Field | Value |', '|---|---|',
             f'| Milestone | {stage} |', f'| Lane | {wp["lane"]} |',
             f'| Type / size | {wp["type"]} / {wp["size"]} |',
             f'| Depends on | {neighbours(wp["deps"])} |',
             f'| Unblocks | {neighbours(wp["unblocks"])} |',
             f'| Human checkpoint | {wp["humanCheckpoint"]} |',
             f'| Owned rules | {code(wp["specRefs"])} |', '',
             '## Scope and deliverables', '', wp['goal'], '',
             '- **Owns in the game repo:** ' + code(wp['owns']) + '.',
             '- **Reads first:** ' + ', '.join(link(path) for path in wp['reads']) + '.',
             '- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.',
             '- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.', '',
             '## Spec, data and interfaces', '']
    if not owned:
        lines += ['This package owns an implementation deliverable rather than a new rule. The linked system tables are inputs, not new rule ownership.', '']
    for (path, section), ids in groups.items():
        lines += [f'### {section}', '', f'Canonical input: {link(path, path.split("/")[-1])[:-1]}#{anchor(section)}).', '']
        for rule in ids:
            lead = re.sub(r'\[([^]]+)\]\([^)]+\)', r'\1', located[rule][2])
            lines.append(f'- **{rule}** {lead}')
        lines.append('')
    lines += ['Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. '
              'Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. '
              'For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.', '',
              '## Acceptance checks', '',
              f'1. **{wp_id}-AC1 — Package outcome.** {wp["goal"]}']
    selected = set()
    for n, offset in enumerate(range(0, len(owned), 4), 2):
        ids = owned[offset:offset + 4]
        scenario = next((s for rule in ids for s in scenarios[rule] if s not in selected), None)
        if scenario:
            selected.add(scenario)
            scenario = re.sub(r'^\d+\. ', '', scenario).replace('**', '')
            scenario = re.sub(r'\[([^]]+)\]\([^)]+\)', r'\1', scenario)
            lines += [f'{n}. **{wp_id}-AC{n} — {code(ids)}.** Run the linked sections’ checks for these rules. '
                      f'Design fixture to include where applicable: {scenario}']
        else:
            lines += [f'{n}. **{wp_id}-AC{n} — {code(ids)}.** Given the linked rule’s stated preconditions, '
                      'exercise each listed contract and assert its exact result, event, refusal or generated output. '
                      'Use the canonical constants and table rows above rather than substituted values.']
    if len(owned) < 17:
        n = 2 + len(range(0, len(owned), 4))
        fallback = ('Run the package checks twice on the same fixture or input; outputs must agree.',
                     'Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.',
                     'Confirm the integration input/output uses the existing consumer interface and names from the linked source.',
                     'Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.',
                     'Record the changed output, fixture or screenshot and show it matches the package deliverable.')
        content = ('Compare shipped IDs, record order and values with the package’s linked data tables.',
                   'Verify each new or changed reference resolves with its schema category; a mistyped ID fails validation.',
                   'Verify the relevant English keys resolve without missing placeholders.',
                   'Refresh the approved frozen ruleset fixture; compare it byte-for-byte with the shipped ruleset.')
        tailored = NO_RULE_CHECKS.get(wp_id, content if wp['type'] == 'content' else ())
        for number, item in islice(enumerate(tailored + fallback, n), 6 - (n - 1)):
            lines.append(f'{number}. **{wp_id}-AC{number}.** {item}')
    lines += ['', '## Verification and handoff', '',
              '- Run ' + choose_checks(wp),
              '- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. '
              'Do not fake unavailable gates; report them and use the milestone verification scope.',
              f'- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in '
              f'`docs/progress/log/{wp_id}.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.',
              '- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. '
              'Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.', '']
    return '\n'.join(lines)


def overview(ordered, descriptions, checkpoints):
    lines = ['# Game development work packages', '',
             'This is the dispatch index for the Civilization-style browser 4X. Use [index.json](index.json) for the '
             'machine-readable DAG and [the project overview](../plan/overview.md) for requirements. '
             'The authoritative gameplay contract is the [design rulebook](../design/README.md), subordinate to '
             '[decisions](../../../decisions.md) and [canonical rulings](../../../canonical-rulings.md).', '',
             '## Dispatch', '',
             'Run `python3 plan/research/_work/wp/check_wp_plan.py` from the checkout root. '
             'Read the [status tracker](../progress/STATUS.md) and the [agent setup guide](../plan/devin-setup.md). '
             'Complete HC-0, then dispatch a ready package whose explicit prerequisites are merged and whose previous milestone is signed off. '
             'One work package = one session = one PR. Use `wp/WP-NNN-slug` (include the suffix on split IDs), at most one package per lane, '
             'and stop if any ownership overlaps or a contract is already being edited.', '',
             'M0 is serial. Use at most three concurrent sessions in M1 and four in M2–M5. '
             'A wave is the current frontier of unmerged packages with all prerequisites merged: take '
             'the lowest ready ID per idle lane until the cap, checking contract serialization and path conflicts. '
             'Recompute after each merge; the tables below are dependencies, not a forced numeric order. '
             'M0 includes WP-040–043, added to split shared contracts before any feature work.', '',
             'The manifest and renderer under `plan/research/_work/wp/` seed this initial catalog. '
             'Only rerender before implementation starts: afterward the index carries live status and PRs, '
             'so update the index and affected briefs together and rerun the validator.', '',
             '| Lane | Ownership |', '|---|---|',
             '| A | Map and military |', '| B | Cities and loyalty |', '| C | Empire and diplomacy |',
             '| D | AI |', '| E | Rendering and animation |', '| F | Interface, input and audio |',
             '| G | Content and assets |', '| H | Infrastructure and contracts |', '',
             '```mermaid', 'flowchart LR', '  M0 --> M1 --> M2 --> M3 --> M4 --> M5', '```', '',
             '## Human checkpoints', '', '| Checkpoint | After | Human action | Budget | Pass |', '|---|---|---|---|---|']
    lines += [f'| {c["id"]} | {c["after"]} | {c["what"]} | {c["time"]} | {c["pass"]} |' for c in checkpoints]
    lines += ['', 'Every package also requires independent review and human approval. Record checkpoint evidence using '
              'the format in TEST-950–970. Revisit progress, simulation and escalations weekly.', '']
    for stage in descriptions:
        wps = [wp for wp in ordered if wp['milestone'] == stage['id']]
        lines += [f'## {stage["id"]}: {stage["title"]} ({len(wps)} packages)', '', stage['goal'], '',
                  f'**Exit gate ({", ".join(stage["humanCheckpoints"])}):** {stage["exit"]}', '',
                  '| Package | Lane | Depends on | Owned rules |', '|---|---|---|---|']
        for wp in wps:
            refs = ', '.join(f'[{dep}](#{dep.lower()})' for dep in wp['deps']) or '—'
            lines.append(f'| <a id="{wp["id"].lower()}"></a>[{wp["id"]}: {wp["title"]}]({brief_path(wp)}) | '
                         f'{wp["lane"]} | {refs} | {code(wp["specRefs"])} |')
        lines.append('')
    return '\n'.join(lines)


def main():
    inventory = json.loads(RULES.read_text(encoding='utf-8'))
    located, scenarios = rule_sources(inventory)
    wps = read_packages()
    stages = [dict(id=key, title=title, goal=goal, exit=exit_, humanCheckpoints=list(checkpoints))
              for key, (title, goal, exit_, checkpoints) in zip(MILESTONES, STAGES)]
    checkpoints = [dict(zip(('id', 'after', 'what', 'time', 'pass'), item)) for item in CHECKPOINTS]
    WPS.mkdir(parents=True, exist_ok=True)
    ordered = list(wps.values())
    for wp in ordered:
        owned = [rule for ref in wp['specRefs'] for rule in expand(ref, located)]
        (WPS / brief_path(wp)).write_text(brief(wp, wps, owned, located, scenarios), encoding='utf-8')
    index = dict(version=1, milestones=stages, checkpoints=checkpoints, wps=ordered)
    (WPS / 'index.json').write_text(json.dumps(index, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    (WPS / 'README.md').write_text(overview(ordered, stages, checkpoints), encoding='utf-8')
    print(f'Rendered initial plan: {len(wps)} package briefs, README.md and index.json.')


if __name__ == '__main__':
    main()

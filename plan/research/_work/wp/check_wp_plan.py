"""Validate the versioned work-package plan. Run with Python 3; no dependencies."""
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import unquote

WORK = Path(__file__).resolve().parent
PLAN = WORK.parents[2]
REPO = PLAN / 'repo'
WPS = REPO / 'docs/workpackages'
INDEX = WPS / 'index.json'
RULES = WORK / 'rule-index.json'
MILESTONES = tuple(f'M{n}' for n in range(6))
RULE_ID = re.compile(r'([A-Z]{2,6})-(\d{3}[a-z]?)')
WP_ID = re.compile(r'WP-\d{3}[a-z]?')
LINK = re.compile(r'(?<!!)\[[^\]\n]+\]\(([^\s)]+)\)')


def expand(reference, ids):
    start, sep, end = reference.partition('..')
    if start not in ids or (sep and end not in ids):
        raise ValueError(f'unknown rule or range endpoint: {reference}')
    if not sep:
        return [start]
    lo, hi = RULE_ID.fullmatch(start), RULE_ID.fullmatch(end)
    if not lo or not hi or lo[1] != hi[1] or lo[2] > hi[2]:
        raise ValueError(f'invalid rule range: {reference}')
    return sorted(rule for rule in ids if rule.startswith(f'{lo[1]}-') and start <= rule <= end)


def brief_path(wp):
    return f'{wp["id"]}-{wp["slug"]}.md'


def check_links(path, text, plan):
    for target in LINK.findall(text):
        part = unquote(target.split('#', 1)[0])
        if not part or '://' in part or part.startswith('mailto:'):
            continue
        source = (path.parent / part).resolve()
        if not source.is_relative_to(plan) or not source.is_file():
            yield f'{path.name}: missing file link {target}'


def validate(index, inventory, repo, wp_dir, plan):
    errors = []
    rows = [rule['id'] for rules in inventory.values() for rule in rules]
    ids = set(rows)
    errors.extend(f'index repeats rule {rule}' for rule, count in Counter(rows).items() if count != 1)
    owners = Counter()
    wps = index['wps']
    by_id = {wp['id']: wp for wp in wps}
    if len(by_id) != len(wps):
        errors.append('duplicate work-package IDs')
    if tuple(item['id'] for item in index['milestones']) != MILESTONES:
        errors.append('expected milestones M0 through M5 in order')
    expected = {brief_path(wp) for wp in wps}
    actual = {path.name for path in wp_dir.glob('WP-*.md')}
    errors.extend(f'missing brief {path}' for path in sorted(expected - actual))
    errors.extend(f'unindexed brief {path}' for path in sorted(actual - expected))
    for relative in ('AGENTS.md', 'REVIEW.md', 'docs/plan/overview.md', 'docs/plan/devin-setup.md',
                     'docs/progress/STATUS.md', 'docs/progress/log/README.md', 'docs/workpackages/README.md'):
        source = repo / relative
        if not source.is_file():
            errors.append(f'missing handoff document {relative}')
        else:
            errors.extend(check_links(source, source.read_text(encoding='utf-8'), plan))
    dependents = {wp_id: set() for wp_id in by_id}
    for wp_id, wp in by_id.items():
        if not WP_ID.fullmatch(wp_id) or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', wp['slug']):
            errors.append(f'{wp_id}: invalid package ID or slug')
        if wp['milestone'] not in MILESTONES or wp['lane'] not in 'ABCDEFGH' or len(wp['lane']) != 1:
            errors.append(f'{wp_id}: invalid milestone or lane')
        if len(set(wp['deps'])) != len(wp['deps']):
            errors.append(f'{wp_id}: repeated dependency')
        for dep in wp['deps']:
            if dep not in by_id:
                errors.append(f'{wp_id}: unknown dependency {dep}')
            else:
                dependents[dep].add(wp_id)
                if by_id[dep]['milestone'] > wp['milestone']:
                    errors.append(f'{wp_id}: dependency {dep} is in a later milestone')
        for reference in wp['specRefs']:
            try:
                owners.update(expand(reference, ids))
            except ValueError as exc:
                errors.append(f'{wp_id}: {exc}')
        for item in wp['reads']:
            source = (repo / item).resolve()
            if not source.is_relative_to(plan) or not source.is_file():
                errors.append(f'{wp_id}: missing planning input {item}')
        brief = wp_dir / brief_path(wp)
        if not brief.is_file():
            continue
        text = brief.read_text(encoding='utf-8')
        declared = re.search(r'^\| Owned rules \| (.+) \|$', text, re.MULTILINE)
        if not declared or re.findall(r'`([^`]+)`', declared[1]) != wp['specRefs']:
            errors.append(f'{wp_id}: brief and index own different rules')
        for field, key in (('Depends on', 'deps'), ('Unblocks', 'unblocks')):
            declared = re.search(rf'^\| {field} \| (.+) \|$', text, re.MULTILINE)
            if not declared or sorted(re.findall(rf'\[({WP_ID.pattern})\]', declared[1])) != sorted(wp[key]):
                errors.append(f'{wp_id}: brief and index disagree on {key}')
        criteria = re.findall(rf'^\d+\. \*\*{wp_id}-AC(\d+)', text, re.MULTILINE)
        minimum, maximum = {'S': (3, 6), 'M': (6, 15)}.get(wp['size'], (1, 0))
        if not minimum <= len(criteria) <= maximum or list(map(int, criteria)) != list(range(1, len(criteria) + 1)):
            errors.append(f'{wp_id}: missing, misnumbered or out-of-budget acceptance criteria')
        errors.extend(check_links(brief, text, plan))
    for wp_id, wp in by_id.items():
        if sorted(dependents[wp_id]) != sorted(wp['unblocks']):
            errors.append(f'{wp_id}: unblocks does not mirror dependencies')
    for rule in sorted(ids):
        if owners[rule] != 1:
            errors.append(f'{rule}: expected one owner, found {owners[rule]}')

    active, finished = set(), set()

    def visit(wp_id, route):
        if wp_id in active:
            errors.append('dependency cycle: ' + ' -> '.join(route + [wp_id]))
        elif wp_id in by_id and wp_id not in finished:
            active.add(wp_id)
            for dep in by_id[wp_id]['deps']:
                visit(dep, route + [wp_id])
            active.remove(wp_id)
            finished.add(wp_id)

    for wp_id in sorted(by_id):
        visit(wp_id, [])
    return errors


def main():
    index = json.loads(INDEX.read_text(encoding='utf-8'))
    inventory = json.loads(RULES.read_text(encoding='utf-8'))
    errors = validate(index, inventory, REPO, WPS, PLAN)
    if errors:
        for error in errors:
            print(f'ERROR {error}')
        return 1
    counts = Counter(wp['milestone'] for wp in index['wps'])
    rules = sum(map(len, inventory.values()))
    print(f'PASS: {len(index["wps"])} work packages; {rules} rules owned exactly once; valid dependency DAG and file references.')
    print(', '.join(f'{milestone}: {counts[milestone]}' for milestone in MILESTONES))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
